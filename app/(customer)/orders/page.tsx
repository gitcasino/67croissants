import Link from "next/link";
import { redirect } from "next/navigation";
import { Package, ChevronRight, Clock } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { EmptyState } from "@/components/ui/empty-state";
import { Badge } from "@/components/ui/badge";
import { statusBadge } from "@/lib/order-status";
import { formatINR, formatDate } from "@/lib/utils";

export const metadata = { title: "My Orders" };

export default async function OrdersPage() {
  const user = await requireAuth();
  if (!user) redirect("/login");

  const orders = await prisma.order.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    include: { items: true },
  });

  return (
    <div className="container py-8 lg:py-10">
      <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">My Orders</h1>
      <p className="mt-1 text-sm text-muted-foreground">Track and manage your orders</p>

      {orders.length === 0 ? (
        <EmptyState
          className="mt-8"
          icon={Package}
          title="No orders yet"
          description="When you place an order, it will appear here so you can track it."
          actionLabel="Start shopping"
          actionHref="/shop"
        />
      ) : (
        <div className="mt-8 space-y-4">
          {orders.map((order) => (
            <Link
              key={order.id}
              href={`/orders/${order.id}`}
              className="block rounded-xl border bg-card p-4 shadow-sm transition-all hover:shadow-md sm:p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold">{order.orderNumber}</span>
                    <Badge variant={statusBadge(order.status).variant}>
                      {statusBadge(order.status).label}
                    </Badge>
                  </div>
                  <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                    <Clock className="h-3.5 w-3.5" />
                    Placed on {formatDate(order.createdAt)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-extrabold">{formatINR(order.total)}</p>
                  <p className="text-xs text-muted-foreground">
                    {order.items.length} {order.items.length === 1 ? "item" : "items"}
                  </p>
                </div>
                <ChevronRight className="hidden h-5 w-5 text-muted-foreground sm:block" />
              </div>
              <div className="mt-3 flex -space-x-2">
                {order.items.slice(0, 4).map((item) => (
                  <div
                    key={item.id}
                    className="h-10 w-10 overflow-hidden rounded-full border-2 border-background bg-muted"
                    style={{
                      backgroundImage: item.image ? `url(${item.image})` : undefined,
                      backgroundSize: "cover",
                      backgroundPosition: "center",
                    }}
                  />
                ))}
                {order.items.length > 4 && (
                  <div className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-background bg-muted text-xs font-bold">
                    +{order.items.length - 4}
                  </div>
                )}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
