import { prisma } from "@/lib/db";
import {
  OrderStatus,
  PaymentStatus,
  type DeliveryOption,
  type PaymentMethod,
  type Prisma,
  type PrismaClient,
} from "@prisma/client";
import { generateOrderNumber } from "@/lib/utils";
import type { CheckoutInput } from "@/lib/validation";

export const DELIVERY_FEES: Record<DeliveryOption, number> = {
  STANDARD: 39,
  EXPRESS: 79,
  SCHEDULED: 29,
};

export const FREE_DELIVERY_THRESHOLD = 499;

type DbClient = PrismaClient | Prisma.TransactionClient;

export class OrderCreationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "OrderCreationError";
  }
}

type CouponForDiscount = {
  discountType: string;
  discountValue: number;
  maxDiscount: number | null;
};

export function calculateTax(subtotal: number) {
  return Math.round(subtotal * 0.05 * 100) / 100;
}

export function calculateCouponDiscount(
  coupon: CouponForDiscount,
  subtotal: number
) {
  let discount =
    coupon.discountType === "PERCENT"
      ? (subtotal * coupon.discountValue) / 100
      : coupon.discountValue;

  if (coupon.maxDiscount !== null) {
    discount = Math.min(discount, coupon.maxDiscount);
  }

  return Math.round(Math.max(0, Math.min(discount, subtotal)) * 100) / 100;
}

export async function validateCoupon(
  code: string,
  subtotal: number,
  userId: string,
  db: DbClient = prisma
) {
  const coupon = await db.coupon.findUnique({
    where: { code: code.toUpperCase() },
  });

  if (!coupon || !coupon.isActive) {
    return { ok: false as const, error: "Invalid or inactive coupon code" };
  }
  if (coupon.expiresAt && coupon.expiresAt < new Date()) {
    return { ok: false as const, error: "This coupon has expired" };
  }
  if (subtotal < coupon.minOrder) {
    return {
      ok: false as const,
      error: `Minimum order of ₹${coupon.minOrder} required`,
    };
  }
  if (coupon.maxUsage !== null && coupon.usedCount >= coupon.maxUsage) {
    return {
      ok: false as const,
      error: "This coupon has reached its usage limit",
    };
  }

  const usedByUser = await db.couponUsage.findFirst({
    where: { couponId: coupon.id, userId },
  });
  if (usedByUser) {
    return { ok: false as const, error: "You have already used this coupon" };
  }

  return {
    ok: true as const,
    coupon,
    discount: calculateCouponDiscount(coupon, subtotal),
  };
}

export async function createOrderFromCart(
  input: CheckoutInput,
  userId: string,
  idempotencyKey: string,
  db: PrismaClient = prisma
) {
  if (!idempotencyKey) {
    throw new OrderCreationError("Idempotency key is required");
  }

  const order = await db.$transaction(async (tx) => {
    const cart = await tx.cart.findUnique({
      where: { userId },
      include: {
        items: {
          include: {
            product: {
              include: { inventory: true },
            },
          },
        },
      },
    });

    if (!cart || cart.items.length === 0) {
      throw new OrderCreationError("Your cart is empty");
    }

    type Line = {
      product: NonNullable<typeof cart.items>[number]["product"];
      quantity: number;
      total: number;
      cartItemId: string;
    };

    const lines: Line[] = [];
    let subTotal = 0;

    for (const item of cart.items) {
      const product = item.product;
      if (!product.isActive) {
        throw new OrderCreationError(`${product.name} is no longer available`);
      }
      const stock = product.inventory?.stock ?? 0;
      if (stock < item.quantity) {
        throw new OrderCreationError(`Insufficient stock for ${product.name}`);
      }
      const total = product.price * item.quantity;
      subTotal += total;
      lines.push({ product, quantity: item.quantity, total, cartItemId: item.id });
    }

    let couponDiscount = 0;
    let couponId: string | null = null;
    let couponCode: string | null = null;
    let coupon: Awaited<ReturnType<typeof validateCoupon>>["coupon"] | null =
      null;

    if (input.couponCode) {
      const normalizedCode = input.couponCode.trim().toUpperCase();
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`${normalizedCode}:${userId}`}))`;

      const res = await validateCoupon(normalizedCode, subTotal, userId, tx);
      if (!res.ok) {
        throw new OrderCreationError(res.error);
      }

      coupon = res.coupon;
      couponDiscount = res.discount;
      couponId = res.coupon.id;
      couponCode = res.coupon.code;
    }

    const deliveryFee =
      subTotal - couponDiscount >= FREE_DELIVERY_THRESHOLD
        ? 0
        : DELIVERY_FEES[input.deliveryOption];
    const tax = calculateTax(subTotal - couponDiscount);
    const total =
      Math.round((subTotal - couponDiscount + deliveryFee + tax) * 100) / 100;

    const address = await tx.address.findFirst({
      where: { id: input.addressId, userId },
    });
    if (!address) {
      throw new OrderCreationError("Please select a valid delivery address");
    }

    for (const line of lines) {
      const updated = await tx.inventory.updateMany({
        where: {
          productId: line.product.id,
          stock: { gte: line.quantity },
        },
        data: { stock: { decrement: line.quantity } },
      });
      if (updated.count === 0) {
        throw new OrderCreationError(
          `Insufficient stock for ${line.product.name}`
        );
      }
    }

    const created = await tx.order.create({
      data: {
        orderNumber: generateOrderNumber(),
        idempotencyKey,
        userId,
        addressId: address.id,
        status: OrderStatus.PLACED,
        paymentStatus: PaymentStatus.PENDING,
        paymentMethod: input.paymentMethod,
        deliveryOption: input.deliveryOption,
        deliverySlot: input.deliverySlot || null,
        subTotal,
        discount: couponDiscount,
        deliveryFee,
        tax,
        total,
        couponCode,
        couponDiscount,
        notes: input.notes || null,
        estimatedDelivery: new Date(Date.now() + 24 * 60 * 60 * 1000),
        items: {
          create: lines.map((line) => ({
            productId: line.product.id,
            name: line.product.name,
            brand: line.product.brand,
            image: line.product.image,
            unit: line.product.unit,
            price: line.product.price,
            quantity: line.quantity,
            total: line.total,
            cartItemId: line.cartItemId,
          })),
        },
      },
      include: { items: true },
    });

    if (couponId && coupon) {
      const where: Prisma.CouponWhereInput = {
        id: couponId,
        isActive: true,
      };
      if (coupon.maxUsage !== null) {
        where.usedCount = { lt: coupon.maxUsage };
      }
      if (coupon.expiresAt) {
        where.OR = [{ expiresAt: null }, { expiresAt: { gt: new Date() } }];
      }

      const claimed = await tx.coupon.updateMany({
        where,
        data: { usedCount: { increment: 1 } },
      });
      if (claimed.count === 0) {
        throw new OrderCreationError("This coupon is no longer available");
      }

      await tx.couponUsage.create({
        data: {
          couponId,
          userId,
          orderId: created.id,
          discount: couponDiscount,
        },
      });
    }

    return created;
  });

  return order;
}

export async function finalizeOrderPayment(
  orderId: string,
  userId: string,
  paymentStatus: PaymentStatus,
  db: PrismaClient = prisma
) {
  return db.$transaction(async (tx) => {
    // Serialize with all cart mutation paths for this user.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('cart:${userId}'))`;
    const existing = await tx.order.findUnique({
      where: { id: orderId, userId },
      include: { items: true },
    });
    if (!existing || existing.status === OrderStatus.CANCELLED) {
      throw new Error("Order is no longer available");
    }
    // Terminal payment states cannot transition to another state.
    // Repeated requests with the same status are idempotent no-ops.
    const terminalStatuses: PaymentStatus[] = [
      PaymentStatus.SUCCESS,
      PaymentStatus.FAILED,
    ];
    if (
      terminalStatuses.includes(existing.paymentStatus) &&
      existing.paymentStatus !== paymentStatus
    ) {
      throw new Error("Invalid payment status transition");
    }
    // Payment status transitions are independent of the cart
    // reconciliation marker and are always applied (idempotently).
    const updated = await tx.order.updateMany({
      where: {
        id: orderId,
        userId,
        status: { not: OrderStatus.CANCELLED },
      },
      data: { paymentStatus },
    });
    if (updated.count === 0) {
      throw new Error("Order is no longer available");
    }

    // Reconcile the cart lines that were part of the checkout
    // snapshot. Each order item may carry the id of the originating
    // cart line (set at order creation). For those lines:
    // - if the line still exists and its current quantity is greater
    //   than the ordered quantity, reduce it by the ordered
    //   quantity (preserving post-checkout increases);
    // - if its current quantity equals the ordered quantity, the
    //   line is removed (fully consumed);
    // - if its current quantity is lower, the customer's reduced
    //   quantity is preserved;
    // - if the line no longer exists (removed by the customer), it
    //   is not recreated.
    // Cart lines that were not part of the checkout snapshot are
    // left untouched.
    // Order items without an originating cart line id (legacy
    // orders) are never reconciled.
    if (!existing.cartReconciled) {
      if (existing.items.some((item) => item.cartItemId !== null)) {
        const cart = await tx.cart.findUnique({
          where: { userId },
          select: { id: true },
        });
        if (cart) {
          const cartItems = await tx.cartItem.findMany({
            where: { cartId: cart.id },
          });
          const byId = new Map(cartItems.map((ci) => [ci.id, ci]));
          for (const item of existing.items) {
            if (!item.cartItemId) continue;
            const ci = byId.get(item.cartItemId);
            if (!ci) continue;
            const c = ci.quantity;
            if (c > item.quantity) {
              await tx.cartItem.update({
                where: { id: ci.id },
                data: { quantity: c - item.quantity },
              });
            } else if (c === item.quantity) {
              await tx.cartItem.delete({ where: { id: ci.id } });
            }
            // c < item.quantity: preserve the customer's reduced quantity.
          }
        }
      }
      await tx.order.update({
        where: { id: orderId },
        data: { cartReconciled: true },
      });
    }

    // Return the final committed order state.
    const finalized = await tx.order.findUnique({
      where: { id: orderId, userId },
      include: { items: true },
    });
    if (!finalized) {
      throw new Error("Order is no longer available");
    }
    return finalized;
  });
}

export async function failOrderAndRelease(
  orderId: string,
  db: PrismaClient = prisma
) {
  return db.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: {
        items: true,
        payments: true,
        couponUse: true,
      },
    });

    if (!order) return false;
    if (order.payments.some((payment) => payment.status === PaymentStatus.SUCCESS)) {
      return false;
    }

    const claimed = await tx.order.updateMany({
      where: {
        id: orderId,
        status: { in: [OrderStatus.PLACED, OrderStatus.CONFIRMED] },
      },
      data: {
        status: OrderStatus.CANCELLED,
        paymentStatus: PaymentStatus.FAILED,
      },
    });
    if (claimed.count === 0) return false;

    await tx.payment.updateMany({
      where: { orderId, status: PaymentStatus.PENDING },
      data: { status: PaymentStatus.FAILED },
    });

    for (const item of order.items) {
      await tx.inventory.updateMany({
        where: { productId: item.productId },
        data: { stock: { increment: item.quantity } },
      });
    }

    if (order.couponUse) {
      const deleted = await tx.couponUsage.deleteMany({
        where: { id: order.couponUse.id },
      });
      if (deleted.count > 0) {
        await tx.coupon.updateMany({
          where: {
            id: order.couponUse.couponId,
            usedCount: { gt: 0 },
          },
          data: { usedCount: { decrement: 1 } },
        });
      }
    }

    return true;
  });
}
