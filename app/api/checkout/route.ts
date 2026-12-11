import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { checkoutSchema, upiSchema, cardSchema } from "@/lib/validation";
import { createOrderFromCart } from "@/lib/services/orders";
import { processPayment, type PaymentResult } from "@/lib/services/payment";
import { prisma } from "@/lib/db";
import { PaymentStatus, OrderStatus } from "@prisma/client";
import { rejectCrossSiteRequest } from "@/lib/http";
import { enforceRateLimit } from "@/lib/rate-limit";

export async function POST(req: Request) {
  const crossSite = rejectCrossSiteRequest(req);
  if (crossSite) return crossSite;
  const user = await requireAuth();
  if (!user) {
    return NextResponse.json({ error: "Please login to place an order" }, { status: 401 });
  }
  const limited = enforceRateLimit(req, "checkout", 10, 60_000, user.id);
  if (limited) return limited;

  try {
    const body = await req.json();
    const parsed = checkoutSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid checkout details" },
        { status: 400 }
      );
    }

    const {
      paymentMethod,
      idempotencyKey: bodyIdempotencyKey,
      ...checkout
    } = parsed.data;
    const headerKey = req.headers.get("idempotency-key")?.trim();
    const idempotencyKey =
      bodyIdempotencyKey ??
      (headerKey && headerKey.length >= 16 && headerKey.length <= 128
        ? headerKey
        : undefined);

    if (idempotencyKey) {
      const existing = await prisma.order.findUnique({
        where: { idempotencyKey },
        include: { payments: true },
      });
      if (existing) {
        if (existing.userId !== user.id) {
          return NextResponse.json({ error: "Invalid request" }, { status: 403 });
        }
        const paid =
          existing.paymentStatus === PaymentStatus.SUCCESS ||
          existing.payments.some(
            (payment) => payment.status === PaymentStatus.SUCCESS
          );
        if (paid) {
          return NextResponse.json({
            success: true,
            duplicate: true,
            orderId: existing.id,
            orderNumber: existing.orderNumber,
            total: existing.total,
          });
        }
        return NextResponse.json(
          {
            error:
              "This checkout attempt did not complete. Please start a new checkout.",
          },
          { status: 409 }
        );
      }
    }
    if (paymentMethod === "UPI") {
      const upi = upiSchema.safeParse(body);
      if (!upi.success) {
        return NextResponse.json({ error: "Enter a valid UPI ID" }, { status: 400 });
      }
    }
    let cardNumber: string | undefined;
    if (paymentMethod === "CARD") {
      const cardInput = body.card ?? body;
      const card = cardSchema.safeParse({
        name: cardInput.name,
        number: String(
          cardInput.number ?? body.cardNumber ?? ""
        ).replace(/\s/g, ""),
        expiry: cardInput.expiry,
        cvv: String(cardInput.cvv ?? ""),
      });
      if (!card.success) {
        return NextResponse.json(
          { error: card.error.issues[0]?.message || "Enter valid card details" },
          { status: 400 }
        );
      }
      cardNumber = card.data.number;
    }

    let order;
    try {
      order = await createOrderFromCart(
        { ...checkout, paymentMethod },
        user.id,
        idempotencyKey
      );
    } catch (e) {
      const code = (e as { code?: string } | null)?.code;
      if (code === "P2002" && idempotencyKey) {
        const existing = await prisma.order.findUnique({
          where: { idempotencyKey },
          include: { payments: true },
        });
        if (existing && existing.userId === user.id) {
          const paid =
            existing.paymentStatus === PaymentStatus.SUCCESS ||
            existing.payments.some(
              (payment) => payment.status === PaymentStatus.SUCCESS
            );
          if (paid) {
            return NextResponse.json({
              success: true,
              duplicate: true,
              orderId: existing.id,
              orderNumber: existing.orderNumber,
              total: existing.total,
            });
          }
          return NextResponse.json(
            {
              error:
                "This checkout attempt did not complete. Please start a new checkout.",
            },
            { status: 409 }
          );
        }
      }
      const message = e instanceof Error ? e.message : "Could not create order";
      return NextResponse.json({ error: message }, { status: 400 });
    }

    // Process payment
    const paymentDetails: Record<string, unknown> =
      paymentMethod === "UPI"
        ? { upiId: body.upiId }
        : paymentMethod === "CARD"
        ? { cardNumber }
        : {};

    let paymentResult: PaymentResult;
    try {
      paymentResult = await processPayment(
        {
          orderId: order.id,
          userId: user.id,
          method: paymentMethod,
          amount: order.total,
        },
        paymentDetails
      );
    } catch {
      paymentResult = {
        success: false,
        transactionId: "",
        status: PaymentStatus.FAILED,
        message: "Payment could not be processed. Please try again.",
      };
    }

    if (!paymentResult.success) {
      // Payment failed: cancel the order, restore the stock that
      // createOrderFromCart decremented, and release any coupon usage so
      // the customer can retry with the same coupon.
      await prisma.$transaction(async (tx) => {
        await tx.order.update({
          where: { id: order.id },
          data: {
            paymentStatus: PaymentStatus.FAILED,
            status: OrderStatus.CANCELLED,
          },
        });
        for (const item of order.items) {
          await tx.inventory.updateMany({
            where: { productId: item.productId },
            data: { stock: { increment: item.quantity } },
          });
        }
        const usage = await tx.couponUsage.findUnique({
          where: { orderId: order.id },
          select: { id: true, couponId: true },
        });
        if (usage) {
          await tx.couponUsage.delete({ where: { id: usage.id } });
          await tx.coupon.update({
            where: { id: usage.couponId },
            data: { usedCount: { decrement: 1 } },
          });
        }
      });
      return NextResponse.json(
        {
          error:
            paymentResult.message || "Payment failed. Please try again.",
          orderId: order.id,
        },
        { status: 402 }
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      const paid = await tx.order.update({
        where: { id: order.id },
        data: {
          paymentStatus: PaymentStatus.SUCCESS,
        },
        include: { items: true },
      });

      const cart = await tx.cart.findUnique({
        where: { userId: user.id },
        select: { id: true },
      });
      if (cart) {
        await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
      }

      return paid;
    });

    return NextResponse.json({
      success: true,
      orderId: updated.id,
      orderNumber: updated.orderNumber,
      total: updated.total,
      transactionId: paymentResult.transactionId,
    });
  } catch (error) {
    console.error("checkout error", error);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
