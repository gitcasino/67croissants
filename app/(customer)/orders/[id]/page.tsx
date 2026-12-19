import Link from "next/link";
import { redirect, notFound } from "next/navigation";
import { ChevronLeft, MapPin, Package, CreditCard } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { Badge } from "@/components/ui/badge";
import { OrderTimeline } from "@/components/orders/order-timeline";
import { ProductImage } from "@/components/products/product-image";
import { PaymentRecord, NoPaymentRecord } from "@/components/orders/payment-record";
import { PrintButton } from "@/components/orders/print-button";
import { statusBadge } from "@/lib/order-status";
import { formatINR, formatDate, formatDateTime } from "@/lib/utils";

export const metadata = { title: "Order Details" };

export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requireAuth();
  if (!user) redirect("/login");

  const order = await prisma.order.findFirst({
    where: { id, userId: user.id },
    include: {
      items: true,
      address: true,
      payments: { orderBy: { createdAt: "desc" }, take: 1 },
    },
  });

  if (!order) notFound();

  return (
    <div className="container py-8 lg:py-10">
      <Link href="/orders" className="mb-4 flex items-center gap-1 text-sm text-muted-foreground hover:text-primary print:hidden">
        <ChevronLeft className="h-4 w-4" />
        Back to My Orders
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">
            Order {order.orderNumber}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Placed on {formatDateTime(order.createdAt)}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={statusBadge(order.status).variant}>
            {statusBadge(order.status).label}
          </Badge>
          <PrintButton />
        </div>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          {/* Tracking */}
          <div className="rounded-2xl border bg-card p-6">
            <h2 className="text-lg font-semibold">Order Tracking</h2>
            <div className="mt-6">
              <OrderTimeline status={order.status} />
            </div>
            {order.estimatedDelivery && order.status !== "DELIVERED" && order.status !== "CANCELLED" && (
              <p className="mt-4 border-t pt-4 text-sm text-muted-foreground">
                Estimated delivery:{" "}
                <span className="font-semibold text-foreground">
                  {formatDate(order.estimatedDelivery)}
                </span>
              </p>
            )}
          </div>

          {/* Items */}
          <div className="rounded-2xl border bg-card p-6">
            <h2 className="text-lg font-semibold">Items</h2>
            <div className="mt-4 divide-y">
              {order.items.map((item) => (
                <div key={item.id} className="flex items-center gap-4 py-3">
                  <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-muted">
                    <ProductImage src={item.image} alt={item.name} fill className="object-cover" />
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-semibold">{item.name}</p>
                    <p className="text-xs text-muted-foreground">{item.brand} · {item.unit}</p>
                    <p className="text-xs text-muted-foreground">Qty: {item.quantity}</p>
                  </div>
                  <span className="text-sm font-semibold">{formatINR(item.total)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Summary */}
        <div className="space-y-6 lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-2xl border bg-card p-6">
            <h2 className="text-lg font-semibold">Order Summary</h2>
            <div className="mt-4 space-y-2 text-sm">
              <Row label="Subtotal" value={formatINR(order.subTotal)} />
              {order.discount > 0 && (
                <Row label="Discount" value={`- ${formatINR(order.discount)}`} valueClass="text-success" />
              )}
              <Row label="Delivery fee" value={order.deliveryFee === 0 ? "FREE" : formatINR(order.deliveryFee)} />
              <Row label="Taxes" value={formatINR(order.tax)} />
              <div className="mt-3 flex justify-between border-t pt-3">
                <span className="text-base font-bold">Total</span>
                <span className="text-base font-extrabold">{formatINR(order.total)}</span>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border bg-card p-6">
            <h2 className="flex items-center gap-2 text-lg font-semibold">
              <CreditCard className="h-5 w-5 text-primary" />
              Payment
            </h2>
            {order.payments[0] ? (
              <PaymentRecord payment={order.payments[0]} orderTotal={order.total} />
            ) : (
              <NoPaymentRecord />
            )}
          </div>

          <div className="rounded-2xl border bg-card p-6">
            <h2 className="flex items-center gap-2 text-lg font-semibold">
              <MapPin className="h-5 w-5 text-primary" />
              Delivering to
            </h2>
            <div className="mt-3 text-sm">
              <p className="font-semibold">{order.address.fullName}</p>
              <p className="text-muted-foreground">
                {order.address.line1}, {order.address.line2 ? order.address.line2 + ", " : ""}
                {order.address.city}, {order.address.state} - {order.address.pincode}
              </p>
              <p className="mt-1 text-muted-foreground">📞 {order.address.phone}</p>
            </div>
          </div>

          {order.deliveryAgent && (
            <div className="rounded-2xl border bg-primary/5 p-6">
              <h2 className="flex items-center gap-2 text-lg font-semibold">
                <Package className="h-5 w-5 text-primary" />
                Delivery Agent
              </h2>
              <p className="mt-2 text-sm font-semibold">{order.deliveryAgent}</p>
              <p className="text-xs text-muted-foreground">Your order is in safe hands.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Row({ label, value, valueClass }: { label: string; value: string; valueClass?: string }) {
  return (
    <div className="flex justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span className={`font-semibold ${valueClass ?? ""}`}>{value}</span>
    </div>
  );
}
