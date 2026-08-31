import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { SalesChart } from "@/components/admin/charts";
import { formatINR } from "@/lib/utils";

export const metadata = { title: "Reports | Admin" };

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export default async function AdminReportsPage() {
  await requireAdmin();

  const now = new Date();

  const [allOrders, monthAgg, couponAgg, topCats] = await Promise.all([
    prisma.order.findMany({
      select: { createdAt: true, total: true, status: true, discount: true },
    }),
    prisma.order.groupBy({ by: ["status"], _sum: { total: true }, _count: { _all: true } }),
    prisma.couponUsage.groupBy({ by: ["couponId"], _sum: { discount: true }, _count: { _all: true }, orderBy: { _sum: { discount: "desc" } }, take: 5 }),
    prisma.orderItem.groupBy({ by: ["productId", "name"], _sum: { total: true }, orderBy: { _sum: { total: "desc" } }, take: 5 }),
  ]);

  const last12Months: { label: string; revenue: number }[] = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    last12Months.push({ label: `${MONTHS[d.getMonth()]} ${String(d.getFullYear()).slice(2)}`, revenue: 0 });
  }
  for (const o of allOrders) {
    const idx = (now.getFullYear() - o.createdAt.getFullYear()) * 12 + (now.getMonth() - o.createdAt.getMonth());
    if (idx >= 0 && idx < 12) last12Months[11 - idx].revenue += o.total;
  }

  const totalRevenue = allOrders.reduce((s, o) => s + o.total, 0);
  const avgOrder = allOrders.length ? totalRevenue / allOrders.length : 0;
  const delivered = monthAgg.find((m) => m.status === "DELIVERED");
  const cancelled = monthAgg.find((m) => m.status === "CANCELLED");
  const deliverRate = allOrders.length ? ((delivered?._count._all ?? 0) / allOrders.length) * 100 : 0;
  const cancelRate = allOrders.length ? ((cancelled?._count._all ?? 0) / allOrders.length) * 100 : 0;
  const discountGiven = allOrders.reduce((s, o) => s + o.discount, 0);

  const topCategories = topCats.map((c) => ({
    name: c.name.length > 18 ? c.name.slice(0, 18) + "…" : c.name,
    revenue: c._sum.total ?? 0,
  }));

  const stats = [
    { label: "Total revenue", value: formatINR(totalRevenue) },
    { label: "Total orders", value: String(allOrders.length) },
    { label: "Avg order value", value: formatINR(avgOrder) },
    { label: "Discounts given", value: formatINR(discountGiven) },
    { label: "Delivery rate", value: `${deliverRate.toFixed(1)}%` },
    { label: "Cancellation rate", value: `${cancelRate.toFixed(1)}%` },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight">Reports</h1>
        <p className="mt-1 text-sm text-muted-foreground">Business performance insights</p>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
        {stats.map((s) => (
          <div key={s.label} className="rounded-2xl border bg-card p-4 shadow-sm">
            <p className="truncate text-lg font-extrabold">{s.value}</p>
            <p className="text-xs text-muted-foreground">{s.label}</p>
          </div>
        ))}
      </div>

      <div className="rounded-2xl border bg-card shadow-sm">
        <div className="border-b px-5 py-4">
          <h2 className="font-semibold">Revenue — Last 12 Months</h2>
          <p className="text-sm text-muted-foreground">All order revenue including cancelled</p>
        </div>
        <div className="p-2">
          <SalesChart data={last12Months.map((m) => ({ ...m, orders: 0 }))} />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="overflow-hidden rounded-2xl border bg-card shadow-sm">
          <div className="border-b px-5 py-4">
            <h2 className="font-semibold">Top Categories by Revenue</h2>
          </div>
          <Table rows={topCategories.map((c) => [c.name, formatINR(c.revenue)])} />
        </div>
        <div className="overflow-hidden rounded-2xl border bg-card shadow-sm">
          <div className="border-b px-5 py-4">
            <h2 className="font-semibold">Coupon Redemption</h2>
          </div>
          {couponAgg.length === 0 ? (
            <p className="p-6 text-sm text-muted-foreground">No coupons redeemed yet.</p>
          ) : (
            <div className="divide-y">
              {couponAgg.map((c) => (
                <div key={c.couponId} className="flex items-center justify-between px-5 py-3 text-sm">
                  <span className="text-muted-foreground">{c.couponId} ({c._count._all} uses)</span>
                  <span className="font-semibold">{formatINR(c._sum.discount ?? 0)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Table({ rows }: { rows: [string, string][] }) {
  return (
    <div className="divide-y">
      {rows.map(([label, value], i) => (
        <div key={i} className="flex items-center justify-between px-5 py-3 text-sm">
          <span className="text-muted-foreground">{label}</span>
          <span className="font-semibold">{value}</span>
        </div>
      ))}
    </div>
  );
}
