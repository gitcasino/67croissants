import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { ChevronLeft, MapPin, CreditCard, Package } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { OrderStatusUpdater } from "@/components/admin/order-status-updater";
import { ProductImage } from "@/components/products/product-image";
import { PaymentRecord, NoPaymentRecord } from "@/components/orders/payment-record";
import { statusBadge } from "@/lib/order-status";
import { formatINR, formatDate, formatDateTime } from "@/lib/utils";

export const metadata = { title: "Order | Admin" };

export default async function AdminOrderDetailPage({ params }: { params: { id: string } }) {
  await requireAdmin();

  const order = await prisma.order.findUnique({
    where: { id: params.id },
    include: {
      items: true,
      address: true,
      user: true,
      payments: { orderBy: { createdAt: "desc" }, take: 1 },
    },
  });
  if (!order) notFound();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/admin/orders" className="mb-2 flex items-center gap-1 text-sm text-muted-foreground hover:text-primary">
            <ChevronLeft className="h-4 w-4" />Back to Orders
          </Link>
          <h1 className="font-display text-2xl font-bold tracking-tight">{order.orderNumber}</h1>
          <p className="mt-1 text-sm text-muted-foreground">Placed on {formatDateTime(order.createdAt)}</p>
        </div>
        <div className="flex items-center gap-3">
          <Badge variant={statusBadge(order.status).variant}>{statusBadge(order.status).label}</Badge>
          <OrderStatusUpdater orderId={order.id} currentStatus={order.status} onUpdated={() => {}} />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {/* Items */}
          <div className="rounded-2xl border bg-card p-6">
            <h2 className="text-lg font-semibold">Items ({order.items.length})</h2>
            <div className="mt-4 divide-y">
              {order.items.map((item) => (
                <div key={item.id} className="flex items-center gap-4 py-3">
                  <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-muted">
                    <ProductImage src={item.image} alt={item.name} fill sizes="56px" className="object-cover" />
                  </div>
                  <div className="flex-1">
                    <p className="font-medium">{item.name}</p>
                    <p className="text-xs text-muted-foreground">{item.brand} · {item.unit} · Qty {item.quantity}</p>
                  </div>
                  <span className="font-semibold">{formatINR(item.total)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-6">
          {/* Customer */}
          <div className="rounded-2xl border bg-card p-6">
            <h2 className="text-lg font-semibold">Customer</h2>
            <p className="mt-2 font-medium">{order.user.name}</p>
            <p className="text-sm text-muted-foreground">{order.user.email}</p>
            <p className="text-sm text-muted-foreground">{order.user.phone ?? "No phone"}</p>
            <p className="mt-2 text-xs text-muted-foreground">Joined {formatDate(order.user.createdAt)}</p>
          </div>

          {/* Shipping */}
          <div className="rounded-2xl border bg-card p-6">
            <h2 className="flex items-center gap-2 text-lg font-semibold">
              <MapPin className="h-5 w-5 text-primary" />Deliver to
            </h2>
            <p className="mt-2 font-medium">{order.address.fullName}</p>
            <p className="text-sm text-muted-foreground">
              {order.address.line1}, {order.address.line2 ? order.address.line2 + ", " : ""}
              {order.address.city}, {order.address.state} - {order.address.pincode}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">📞 {order.address.phone}</p>
            {order.deliveryAgent && (
              <div className="mt-3 flex items-center gap-1.5 border-t pt-3 text-sm">
                <Package className="h-4 w-4 text-primary" />
                <span className="font-medium">{order.deliveryAgent}</span>
              </div>
            )}
          </div>

          {/* Payment & totals */}
          <div className="rounded-2xl border bg-card p-6">
            <h2 className="flex items-center gap-2 text-lg font-semibold">
              <CreditCard className="h-5 w-5 text-primary" />Payment
            </h2>
            {order.payments[0] ? (
              <PaymentRecord payment={order.payments[0]} orderTotal={order.total} />
            ) : (
              <NoPaymentRecord />
            )}
            <div className="mt-4 space-y-2 border-t pt-3 text-sm">
              <Row label="Subtotal" value={formatINR(order.subTotal)} />
              {order.discount > 0 && <Row label="Discount" value={`- ${formatINR(order.discount)}`} />}
              <Row label="Delivery" value={order.deliveryFee === 0 ? "FREE" : formatINR(order.deliveryFee)} />
              <Row label="Tax" value={formatINR(order.tax)} />
              <div className="flex justify-between border-t pt-2">
                <span className="font-bold">Total</span>
                <span className="font-extrabold">{formatINR(order.total)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-semibold">{value}</span>
    </div>
  );
}
