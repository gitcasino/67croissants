import { prisma } from "@/lib/db";
import { PaymentStatus } from "@prisma/client";
import type { PaymentMethod, PrismaClient } from "@prisma/client";

export type InitPaymentInput = {
  orderId: string;
  userId: string;
  method: PaymentMethod;
  amount: number;
};

export type PaymentResult = {
  success: boolean;
  transactionId: string | null;
  status: PaymentStatus;
  captured: boolean;
  message?: string;
};

async function generateTransactionId(): Promise<string> {
  return `TXN-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
}

async function simulateNetworkDelay() {
  const delay = Number(process.env.PAYMENT_SIMULATION_DELAY_MS ?? 1200);
  if (!Number.isFinite(delay) || delay <= 0) return;
  await new Promise((resolve) => setTimeout(resolve, delay));
}

export async function processPayment(
  input: InitPaymentInput,
  paymentDetails?: Record<string, unknown>,
  db: PrismaClient = prisma
): Promise<PaymentResult> {
  await simulateNetworkDelay();

  const success =
    input.method === "COD" ? true : validateDemoPayment(input.method, paymentDetails);
  const captured = success && input.method !== "COD";
  const status: PaymentStatus =
    input.method === "COD" ? "PENDING" : success ? "SUCCESS" : "FAILED";
  const transactionId = input.method === "COD" ? null : await generateTransactionId();

  const metadata: {
    method: PaymentMethod;
    demo: true;
    failureReason?: string;
  } = {
    method: input.method,
    demo: true,
  };
  if (!success) {
    metadata.failureReason =
      input.method === "UPI" ? "upi_declined_demo" : "card_declined_demo";
  }

  await db.payment.create({
    data: {
      orderId: input.orderId,
      userId: input.userId,
      method: input.method,
      amount: input.amount,
      status,
      transactionId,
      provider: "67croissants-demo",
      metadata,
    },
  });

  return {
    success,
    transactionId,
    status,
    captured,
    message: !success
      ? "Payment failed. Please try again."
      : input.method === "COD"
      ? "Order placed. Pay on delivery."
      : "Payment successful",
  };
}

function validateDemoPayment(
  method: PaymentMethod,
  details?: Record<string, unknown>
): boolean {
  if (method === "UPI") {
    const upi = details?.upiId as string;
    if (!upi) return false;
    if (upi.toLowerCase().includes("fail")) return false;
    return /\S+@\S+/.test(upi);
  }
  if (method === "CARD") {
    const number = (details?.cardNumber as string) || "";
    if (!number) return false;
    if (number.endsWith("4242")) return false;
    return /^\d{16}$/.test(number);
  }
  if (method === "COD") return true;
  return false;
}
