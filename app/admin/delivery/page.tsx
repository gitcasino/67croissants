import Link from "next/link";
import { Truck, PackageOpen } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { statusBadge } from "@/lib/order-status";
import { formatINR, formatDate } from "@/lib/utils";
import { OrderStatus } from "@prisma/client";

export const metadata = { title: "Delivery | Admin" };

const ACTIVE_STATUSES: OrderStatus[] = ["CONFIRMED", "PACKED", "OUT_FOR_DELIVERY", "PLACED"];

export default async function AdminDeliveryPage() {
  await requireAdmin();

  const [orders, agentCount] = await Promise.all([
    prisma.order.findMany({
      where: { status: { in: ACTIVE_STATUSES } },
      include: { user: true, items: true, address: true },
      orderBy: { createdAt: "asc" },
    }),
    prisma.order.count({ where: { deliveryAgent: { not: null } } }),
  ]);

  const queued = orders.filter((o) => o.status === "PLACED").length;
  const inTransit = orders.filter((o) => o.status === "OUT_FOR_DELIVERY").length;
  const packed = orders.filter((o) => o.status === "PACKED").length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight">Delivery</h1>
        <p className="mt-1 text-sm text-muted-foreground">Manage and track active deliveries</p>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Metric label="Active orders" value={String(orders.length)} />
        <Metric label="In queue" value={String(queued)} />
        <Metric label="Packed" value={String(packed)} />
        <Metric label="Out for delivery" value={String(inTransit)} />
      </div>

      {orders.length === 0 ? (
        <div className="rounded-2xl border bg-card p-10 text-center">
          <PackageOpen className="mx-auto h-10 w-10 text-muted-foreground" />
          <p className="mt-3 text-sm text-muted-foreground">No active deliveries. Nice — all caught up!</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border bg-card shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-xs text-muted-foreground">
                  <th className="px-5 py-3 font-medium">Order</th>
                  <th className="px-5 py-3 font-medium">Customer</th>
                  <th className="px-5 py-3 font-medium">Destination</th>
                  <th className="px-5 py-3 font-medium">Items</th>
                  <th className="px-5 py-3 font-medium">Total</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium">Agent</th>
                  <th className="px-5 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o.id} className="border-b last:border-0 hover:bg-muted/40">
                    <td className="px-5 py-3 font-semibold">{o.orderNumber}</td>
                    <td className="px-5 py-3">{o.user.name}</td>
                    <td className="px-5 py-3 text-muted-foreground">{o.address.city}, {o.address.pincode}</td>
                    <td className="px-5 py-3">{o.items.length}</td>
                    <td className="px-5 py-3 font-semibold">{formatINR(o.total)}</td>
                    <td className="px-5 py-3">
                      <Badge variant={statusBadge(o.status).variant}>{statusBadge(o.status).label}</Badge>
                    </td>
                    <td className="px-5 py-3">{o.deliveryAgent || <span className="text-muted-foreground">—</span>}</td>
                    <td className="px-5 py-3 text-right">
                      <Button asChild variant="ghost" size="sm">
                        <Link href={`/admin/orders/${o.id}`}>Manage</Link>
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <p className="text-xs text-muted-foreground">
        Reports: <Truck className="ml-0.5 inline h-3.5 w-3.5" /> {agentCount} orders currently assigned to a delivery agent.
      </p>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border bg-card p-4 shadow-sm">
      <p className="text-2xl font-extrabold">{value}</p>
      <p className="text-xs text-muted-foreground">{label}</p>
    </div>
  );
}
