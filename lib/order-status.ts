import type { OrderStatus, PaymentStatus } from "@prisma/client";

export const ORDER_STATUS_FLOW: OrderStatus[] = [
  "PLACED",
  "CONFIRMED",
  "PACKED",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
];

export const STATUS_LABELS: Record<OrderStatus, string> = {
  PLACED: "Order Placed",
  CONFIRMED: "Confirmed",
  PACKED: "Packed",
  OUT_FOR_DELIVERY: "Out for Delivery",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
};

export const STATUS_DESCRIPTIONS: Record<OrderStatus, string> = {
  PLACED: "Your order has been placed successfully",
  CONFIRMED: "Your order has been confirmed",
  PACKED: "Your items are being packed with care",
  OUT_FOR_DELIVERY: "Your order is on the way to you",
  DELIVERED: "Your order has been delivered. Enjoy!",
  CANCELLED: "This order has been cancelled",
};

export function statusBadge(status: OrderStatus): {
  label: string;
  variant: "success" | "warning" | "info" | "muted" | "destructive";
} {
  switch (status) {
    case "DELIVERED":
      return { label: "Delivered", variant: "success" };
    case "OUT_FOR_DELIVERY":
      return { label: "Out for Delivery", variant: "info" };
    case "PACKED":
      return { label: "Packed", variant: "warning" };
    case "CONFIRMED":
      return { label: "Confirmed", variant: "muted" };
    case "PLACED":
      return { label: "Placed", variant: "muted" };
    case "CANCELLED":
      return { label: "Cancelled", variant: "destructive" };
  }
}

export function paymentBadge(status: PaymentStatus): string {
  switch (status) {
    case "SUCCESS":
      return "Paid";
    case "PENDING":
      return "Pending";
    case "FAILED":
      return "Failed";
    case "REFUNDED":
      return "Refunded";
  }
}
