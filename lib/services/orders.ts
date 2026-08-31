import { prisma } from "@/lib/db";
import {
  OrderStatus,
  PaymentStatus,
  type PaymentMethod,
  type DeliveryOption,
  type Prisma,
} from "@prisma/client";
import { generateOrderNumber } from "@/lib/utils";
import type { CheckoutInput } from "@/lib/validation";

export const DELIVERY_FEES: Record<DeliveryOption, number> = {
  STANDARD: 39,
  EXPRESS: 79,
  SCHEDULED: 29,
};

export const FREE_DELIVERY_THRESHOLD = 499;

export function calculateTax(subtotal: number) {
  return Math.round(subtotal * 0.05 * 100) / 100;
}

export async function validateCoupon(
  code: string,
  subtotal: number,
  userId: string
) {
  const coupon = await prisma.coupon.findUnique({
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
  if (coupon.maxUsage && coupon.usedCount >= coupon.maxUsage) {
    return { ok: false as const, error: "This coupon has reached its usage limit" };
  }

  const usedByUser = await prisma.couponUsage.findFirst({
    where: { couponId: coupon.id, userId },
  });
  if (usedByUser) {
    return { ok: false as const, error: "You have already used this coupon" };
  }

  let discount = 0;
  if (coupon.discountType === "PERCENT") {
    discount = (subtotal * coupon.discountValue) / 100;
    if (coupon.maxDiscount) discount = Math.min(discount, coupon.maxDiscount);
  } else {
    discount = coupon.discountValue;
  }

  return {
    ok: true as const,
    coupon,
    discount: Math.round(discount * 100) / 100,
  };
}

export async function createOrderFromCart(input: CheckoutInput, userId: string) {
  const cart = await prisma.cart.findUnique({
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
    throw new Error("Your cart is empty");
  }

  // Build order line items and validate stock
  type Line = {
    product: NonNullable<typeof cart.items>[number]["product"];
    quantity: number;
    total: number;
  };

  const lines: Line[] = [];
  let subTotal = 0;

  for (const item of cart.items) {
    const product = item.product;
    if (!product.isActive) {
      throw new Error(`${product.name} is no longer available`);
    }
    const stock = product.inventory?.stock ?? 0;
    if (stock < item.quantity) {
      throw new Error(`Insufficient stock for ${product.name}`);
    }
    const total = product.price * item.quantity;
    subTotal += total;
    lines.push({ product, quantity: item.quantity, total });
  }

  // Coupon
  let couponDiscount = 0;
  let couponId: string | null = null;
  let couponCode: string | null = null;
  if (input.couponCode) {
    const res = await validateCoupon(input.couponCode, subTotal, userId);
    if (!res.ok) {
      throw new Error(res.error);
    }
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

  const orderNumber = generateOrderNumber();

  // Check address belongs to user
  const address = await prisma.address.findFirst({
    where: { id: input.addressId, userId },
  });
  if (!address) {
    throw new Error("Please select a valid delivery address");
  }

  // Transaction
  const order = await prisma.$transaction(async (tx) => {
    // Decrement inventory atomically
    for (const line of lines) {
      const updated = await tx.inventory.updateMany({
        where: {
          productId: line.product.id,
          stock: { gte: line.quantity },
        },
        data: { stock: { decrement: line.quantity } },
      });
      if (updated.count === 0) {
        throw new Error(`Insufficient stock for ${line.product.name}`);
      }
    }

    const created = await tx.order.create({
      data: {
        orderNumber,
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
          })),
        },
      },
      include: { items: true },
    });

    if (couponId) {
      await tx.couponUsage.create({
        data: {
          couponId,
          userId,
          orderId: created.id,
          discount: couponDiscount,
        },
      });
      await tx.coupon.update({
        where: { id: couponId },
        data: { usedCount: { increment: 1 } },
      });
    }

    // Clear cart
    await tx.cartItem.deleteMany({ where: { cartId: cart.id } });

    return created;
  });

  return order;
}
