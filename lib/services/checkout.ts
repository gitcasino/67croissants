import { PaymentStatus, type Order, type Payment, type PrismaClient } from "@prisma/client";
import {
  createOrderFromCart,
  failOrderAndRelease,
  finalizeOrderPayment,
  OrderCreationError,
} from "@/lib/services/orders";
import { processPayment, type PaymentResult } from "@/lib/services/payment";
import { prisma } from "@/lib/db";
import type { CheckoutInput } from "@/lib/validation";

export type CheckoutErrorCode =
  | "IDEMPOTENCY_KEY_REQUIRED"
  | "INVALID_IDEMPOTENCY_KEY"
  | "PAYMENT_FAILED"
  | "CHECKOUT_FAILED"
  | "CHECKOUT_IN_PROGRESS"
  | "CHECKOUT_NEEDS_REVIEW"
  | "ORDER_FAILED";

export class CheckoutError extends Error {
  code: CheckoutErrorCode;
  status: number;
  orderId?: string;

  constructor(
    code: CheckoutErrorCode,
    status: number,
    message: string,
    orderId?: string
  ) {
    super(message);
    this.name = "CheckoutError";
    this.code = code;
    this.status = status;
    this.orderId = orderId;
  }
}

export type CheckoutPaymentDetails = {
  upiId?: string;
  cardNumber?: string;
};

export type CheckoutSuccess = {
  success: true;
  orderId: string;
  orderNumber: string;
  total: number;
  paymentStatus: PaymentStatus;
  transactionId: string | null;
  duplicate?: true;
};

type ExistingOrder = Order & { payments: Payment[] };

function successResult(order: Order, duplicate: boolean, transactionId: string | null): CheckoutSuccess {
  return {
    success: true,
    orderId: order.id,
    orderNumber: order.orderNumber,
    total: order.total,
    paymentStatus: order.paymentStatus,
    transactionId,
    ...(duplicate ? { duplicate: true as const } : {}),
  };
}

async function resolveExistingOrder(
  existing: ExistingOrder,
  userId: string,
  db: PrismaClient
): Promise<CheckoutSuccess> {
  if (existing.userId !== userId) {
    throw new CheckoutError(
      "INVALID_IDEMPOTENCY_KEY",
      403,
      "Invalid checkout key"
    );
  }

  const successfulPayment = existing.payments.find(
    (payment) => payment.status === PaymentStatus.SUCCESS
  );

  if (existing.status === "CANCELLED") {
    if (successfulPayment) {
      throw new CheckoutError(
        "CHECKOUT_NEEDS_REVIEW",
        409,
        "This payment needs support review.",
        existing.id
      );
    }
    throw new CheckoutError(
      "CHECKOUT_FAILED",
      409,
      "This checkout attempt did not complete. Please start a new checkout.",
      existing.id
    );
  }

  if (successfulPayment || existing.paymentStatus === PaymentStatus.SUCCESS) {
    const finalized = await finalizeOrderPayment(
      existing.id,
      userId,
      PaymentStatus.SUCCESS,
      db
    );
    return successResult(
      finalized,
      true,
      successfulPayment?.transactionId ?? null
    );
  }

  if (
    existing.paymentMethod === "COD" &&
    existing.paymentStatus !== PaymentStatus.FAILED
  ) {
    const finalized = await finalizeOrderPayment(
      existing.id,
      userId,
      PaymentStatus.PENDING,
      db
    );
    return successResult(finalized, true, null);
  }

  const failedPayment = existing.payments.some(
    (payment) => payment.status === PaymentStatus.FAILED
  );
  if (failedPayment || existing.paymentStatus === PaymentStatus.FAILED) {
    await failOrderAndRelease(existing.id, db);
    throw new CheckoutError(
      "CHECKOUT_FAILED",
      409,
      "This checkout attempt did not complete. Please start a new checkout.",
      existing.id
    );
  }

  throw new CheckoutError(
    "CHECKOUT_IN_PROGRESS",
    409,
    "This checkout is still processing. Please wait and retry with the same checkout key.",
    existing.id
  );
}

async function findExistingOrder(
  idempotencyKey: string,
  db: PrismaClient
): Promise<ExistingOrder | null> {
  return db.order.findUnique({
    where: { idempotencyKey },
    include: { payments: true },
  });
}

function isUniqueConstraintError(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    (error as { code?: unknown }).code === "P2002"
  );
}

export async function placeOrder(
  input: CheckoutInput,
  userId: string,
  idempotencyKey: string | null,
  paymentDetails: CheckoutPaymentDetails,
  db: PrismaClient = prisma
): Promise<CheckoutSuccess> {
  if (!idempotencyKey) {
    throw new CheckoutError(
      "IDEMPOTENCY_KEY_REQUIRED",
      400,
      "A checkout idempotency key is required"
    );
  }

  const existing = await findExistingOrder(idempotencyKey, db);
  if (existing) {
    return resolveExistingOrder(existing, userId, db);
  }

  let order;
  try {
    order = await createOrderFromCart(input, userId, idempotencyKey, db);
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      const raced = await findExistingOrder(idempotencyKey, db);
      if (raced) {
        return resolveExistingOrder(raced, userId, db);
      }
    }
    if (error instanceof OrderCreationError) {
      throw new CheckoutError("ORDER_FAILED", 400, error.message);
    }
    throw error;
  }

  let paymentResult: PaymentResult;
  try {
    paymentResult = await processPayment(
      {
        orderId: order.id,
        userId,
        method: input.paymentMethod,
        amount: order.total,
      },
      paymentDetails,
      db
    );
  } catch {
    paymentResult = {
      success: false,
      transactionId: null,
      status: PaymentStatus.FAILED,
      captured: false,
      message: "Payment could not be processed. Please try again.",
    };
  }

  const successfulPayment = await db.payment.findFirst({
    where: { orderId: order.id, status: PaymentStatus.SUCCESS },
  });
  if (successfulPayment) {
    const finalized = await finalizeOrderPayment(
      order.id,
      userId,
      PaymentStatus.SUCCESS,
      db
    );
    return successResult(
      finalized,
      false,
      successfulPayment.transactionId ?? null
    );
  }

  if (!paymentResult.success) {
    await failOrderAndRelease(order.id, db);
    throw new CheckoutError(
      "PAYMENT_FAILED",
      402,
      paymentResult.message || "Payment failed. Please try again.",
      order.id
    );
  }

  const finalStatus =
    paymentResult.status === PaymentStatus.SUCCESS
      ? PaymentStatus.SUCCESS
      : PaymentStatus.PENDING;

  try {
    const finalized = await finalizeOrderPayment(
      order.id,
      userId,
      finalStatus,
      db
    );
    return successResult(finalized, false, paymentResult.transactionId);
  } catch {
    throw new CheckoutError(
      "CHECKOUT_IN_PROGRESS",
      409,
      "Payment received but the order confirmation is still processing. Retry with the same checkout key.",
      order.id
    );
  }
}
