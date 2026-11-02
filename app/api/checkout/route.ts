import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { checkoutSchema, upiSchema, cardSchema } from "@/lib/validation";
import { createOrderFromCart } from "@/lib/services/orders";
import { processPayment } from "@/lib/services/payment";
import { prisma } from "@/lib/db";
import { PaymentStatus, OrderStatus } from "@prisma/client";
import { z } from "zod";

export async function POST(req: Request) {
  const user = await requireAuth();
  if (!user) {
    return NextResponse.json({ error: "Please login to place an order" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = checkoutSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid checkout details" },
        { status: 400 }
      );
    }

    // Validate payment details based on method
    const { paymentMethod, ...checkout } = parsed.data;
    if (paymentMethod === "UPI") {
      const upi = upiSchema.safeParse(body);
      if (!upi.success) {
        return NextResponse.json({ error: "Enter a valid UPI ID" }, { status: 400 });
      }
    }
    let cardNumber: string | undefined;
    if (paymentMethod === "CARD") {
      // Users type card numbers with spaces; normalize before validating.
      const normalized = {
        ...body,
        number: String(body.number ?? "").replace(/\s/g, ""),
      };
      const card = cardSchema.safeParse(normalized);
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
      order = await createOrderFromCart({ ...checkout, paymentMethod }, user.id);
    } catch (e) {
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

    const paymentResult = await processPayment(
      {
        orderId: order.id,
        userId: user.id,
        method: paymentMethod,
        amount: order.total,
      },
      paymentDetails
    );

    if (!paymentResult.success && paymentMethod !== "COD") {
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

    const updated = await prisma.order.update({
      where: { id: order.id },
      data: {
        paymentStatus: PaymentStatus.SUCCESS,
      },
      include: { items: true },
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
