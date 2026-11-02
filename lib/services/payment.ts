import { prisma } from "@/lib/db";
import { PaymentStatus } from "@prisma/client";
import type { PaymentMethod } from "@prisma/client";

/**
 * 67CROISSANTS Demo Payment Service.
 *
 * In production this would call a real payment gateway (e.g. Razorpay).
 * Each provider implements the same interface (createPaymentIntent, processPayment).
 * The checkout flow only depends on this interface, so adding a real provider
 * later does not require rewriting the checkout.
 */

export type InitPaymentInput = {
  orderId: string;
  userId: string;
  method: PaymentMethod;
  amount: number;
};

export type PaymentResult = {
  success: boolean;
  transactionId: string;
  status: PaymentStatus;
  message?: string;
};

async function generateTransactionId(): Promise<string> {
  return `TXN-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
}

async function simulateNetworkDelay() {
  return new Promise((resolve) => setTimeout(resolve, 1200));
}

export async function processPayment(
  input: InitPaymentInput,
  paymentDetails?: Record<string, unknown>
): Promise<PaymentResult> {
  await simulateNetworkDelay();

  // In a real integration this would:
  // 1. Create an order on the gateway
  // 2. Redirect/collect payment
  // 3. Verify webhook/signature
  // 4. Return the transaction status
  const transactionId = await generateTransactionId();
  const success =
    input.method === "COD" ? true : validateDemoPayment(input.method, paymentDetails);

  const status: PaymentStatus = success ? "SUCCESS" : "FAILED";

  // Metadata is stored on the Payment row for audit. Demo payments are
  // clearly labelled so they can never be mistaken for real captures.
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

  await prisma.payment.create({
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
    message: success
      ? input.method === "COD"
        ? "Order placed. Pay on delivery."
        : "Payment successful"
      : "Payment failed. Please try again.",
  };
}

function validateDemoPayment(
  method: PaymentMethod,
  details?: Record<string, unknown>
): boolean {
  if (method === "UPI") {
    const upi = details?.upiId as string;
    if (!upi) return false;
    // Simulate failure for an obviously fake UPI id to demonstrate error handling
    if (upi.toLowerCase().includes("fail")) return false;
    return /\S+@\S+/.test(upi);
  }
  if (method === "CARD") {
    const number = (details?.cardNumber as string) || "";
    if (!number) return false;
    if (number.endsWith("4242")) return false; // simulate decline
    return /^\d{16}$/.test(number);
  }
  if (method === "COD") return true;
  return false;
}
