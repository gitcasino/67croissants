import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckCircle2, Package, Truck, ArrowRight, MapPin, Calendar } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { paymentBadge } from "@/lib/order-status";
import { formatINR, formatDate } from "@/lib/utils";

export default async function CheckoutSuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ order?: string; num?: string }>;
}) {
  const resolvedSearchParams = await searchParams;
  const user = await requireAuth();
  if (!resolvedSearchParams.order) redirect("/");

  const order = user
    ? await prisma.order.findFirst({
        where: { id: resolvedSearchParams.order, userId: user.id },
        include: { items: true, address: true },
      })
    : null;

  if (!order) redirect("/");

  const isConfirmed =
    order.paymentMethod === "COD"
      ? order.status !== "CANCELLED" &&
        order.paymentStatus !== "FAILED"
      : order.paymentStatus === "SUCCESS";

  if (!isConfirmed) redirect(`/orders/${order.id}`);

  return (
    <div className="container max-w-2xl py-10 lg:py-16">
      <div className="text-center">
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-success/10 text-success">
          <CheckCircle2 className="h-12 w-12" />
        </div>
        <h1 className="mt-5 font-display text-2xl font-bold sm:text-3xl">
          Order placed successfully!
        </h1>
        <p className="mt-2 text-muted-foreground">
          Thank you for shopping with 67Croissants. Your order is confirmed.
          {order.paymentMethod === "COD"
            ? " Payment is due on delivery."
            : " Payment was processed by the demo provider."}
        </p>
        <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-muted px-4 py-2 text-sm">
          <Package className="h-4 w-4 text-primary" />
          Order <span className="font-bold">{order.orderNumber}</span>
        </div>
      </div>

      <div className="mt-8 overflow-hidden rounded-2xl border bg-card shadow-sm">
        {/* Header */}
        <div className="grid grid-cols-2 gap-4 border-b bg-muted/40 p-5 text-sm sm:grid-cols-4">
          <div>
            <p className="text-muted-foreground">Order date</p>
            <p className="font-semibold">{formatDate(order.createdAt)}</p>
          </div>
          <div>
            <p className="text-muted-foreground">Payment</p>
            <p className="font-semibold">
              {order.paymentMethod} · {paymentBadge(order.paymentStatus)}
            </p>
          </div>
          <div>
            <p className="text-muted-foreground">Delivery</p>
            <p className="font-semibold capitalize">
              {order.deliveryOption.toLowerCase()}
            </p>
          </div>
          <div>
            <p className="text-muted-foreground">Total</p>
            <p className="font-semibold">{formatINR(order.total)}</p>
          </div>
        </div>

        {/* Items */}
        <div className="p-5">
          <h2 className="text-sm font-semibold text-muted-foreground">Items</h2>
          <div className="mt-3 space-y-2">
            {order.items.map((item) => (
              <div key={item.id} className="flex justify-between text-sm">
                <span className="text-foreground">
                  {item.name} <span className="text-muted-foreground">× {item.quantity}</span>
                </span>
                <span className="font-medium">{formatINR(item.total)}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Delivery address */}
        <div className="border-t bg-muted/20 p-5 text-sm">
          <div className="flex items-start gap-2">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <div>
              <p className="font-semibold">{order.address.fullName}</p>
              <p className="text-muted-foreground">
                {order.address.line1}, {order.address.line2 ? order.address.line2 + ", " : ""}
                {order.address.city}, {order.address.state} - {order.address.pincode}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-6 flex flex-col items-center gap-3">
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Calendar className="h-4 w-4" />
          Estimated delivery:{" "}
          <span className="font-semibold text-foreground">
            {order.estimatedDelivery ? formatDate(order.estimatedDelivery) : "Tomorrow"}
          </span>
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Button asChild className="gap-1.5">
            <Link href={`/orders/${order.id}`}>
              <Truck className="h-4 w-4" />
              Track Order
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/shop">
              Continue Shopping
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
