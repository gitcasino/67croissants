import Link from "next/link";
import { redirect } from "next/navigation";
import {
  IndianRupee,
  ShoppingCart,
  Package,
  Users,
  TrendingUp,
  AlertTriangle,
  ArrowRight,
  UserCheck,
} from "lucide-react";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { SalesChart, StatusPieChart, TopProductsChart } from "@/components/admin/charts";
import { statusBadge } from "@/lib/order-status";
import { formatINR, formatDate } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ProductImage } from "@/components/products/product-image";

export const metadata = { title: "Dashboard | Admin" };

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default async function AdminDashboardPage() {
  await requireAdmin();

  const now = new Date();

  const [totalOrders, revenueAgg, productCount, customerCount, statusGroups, weekOrders, recentOrders, lowStock] =
    await Promise.all([
      prisma.order.count(),
      prisma.order.aggregate({ _sum: { total: true } }),
      prisma.product.count(),
      prisma.user.count({ where: { role: "CUSTOMER" } }),
      prisma.order.groupBy({ by: ["status"], _count: { _all: true } }),
      prisma.order.findMany({
        where: { createdAt: { gte: new Date(now.getTime() - 7 * 86400000) } },
        select: { createdAt: true, total: true },
      }),
      prisma.order.findMany({
        orderBy: { createdAt: "desc" },
        take: 6,
        include: { user: true, items: true },
      }),
      prisma.inventory.findMany({
        where: { stock: { lte: prisma.inventory.fields.reorderPoint } },
        include: { product: true },
        orderBy: { stock: "asc" },
        take: 6,
      }),
    ]);

  const revenue = revenueAgg._sum.total ?? 0;

  const labelFor = (d: Date) => {
    const date = new Date(d);
    return `${DAYS[date.getDay()]} ${date.getDate()}/${date.getMonth() + 1}`;
  };

  const weekMap = new Map<string, { label: string; revenue: number; orders: number }>();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 86400000);
    weekMap.set(labelFor(d), { label: labelFor(d), revenue: 0, orders: 0 });
  }
  for (const o of weekOrders) {
    const key = labelFor(o.createdAt);
    if (weekMap.has(key)) {
      weekMap.get(key)!.revenue += o.total;
      weekMap.get(key)!.orders += 1;
    }
  }
  const salesData = Array.from(weekMap.values());

  const statusCount: Record<string, number> = {};
  statusGroups.forEach((g) => { statusCount[g.status] = g._count._all; });
  const statusPieData = Object.entries(statusCount)
    .map(([key, value]) => ({ key, value, name: statusBadge(key as any).label }));

  const topProductsAgg = await prisma.orderItem.groupBy({
    by: ["productId", "name"],
    _sum: { total: true },
    orderBy: { _sum: { total: "desc" } },
    take: 6,
  });
  const topProducts = topProductsAgg
    .map((p) => ({ name: p.name.length > 18 ? p.name.slice(0, 18) + "…" : p.name, revenue: p._sum.total ?? 0 }));

  const metrics = [
    { label: "Revenue", value: formatINR(revenue), icon: IndianRupee, delta: "All time" },
    { label: "Orders", value: String(totalOrders), icon: ShoppingCart, delta: "Total to date" },
    { label: "Products", value: String(productCount), icon: Package, delta: "In catalog" },
    { label: "Customers", value: String(customerCount), icon: Users, delta: "Registered" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Dashboard</h1>
          <p className="mt-1 text-sm text-muted-foreground">Your store at a glance</p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href="/admin/reports">
            <TrendingUp className="h-4 w-4" />
            Full Report
          </Link>
        </Button>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {metrics.map((m) => {
          const Icon = m.icon;
          return (
            <div key={m.label} className="rounded-2xl border bg-card p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Icon className="h-5 w-5" />
                </span>
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-success/10 text-success">
                  <UserCheck className="h-3.5 w-3.5" />
                </span>
              </div>
              <p className="mt-4 truncate text-2xl font-extrabold">{m.value}</p>
              <p className="text-xs text-muted-foreground">{m.label}</p>
              <p className="mt-1 text-xs font-medium text-muted-foreground/70">{m.delta}</p>
            </div>
          );
        })}
      </div>

      {/* Charts row */}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <SalesChart data={salesData} />
        </div>
        <StatusPieChart data={statusPieData} />
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <TopProductsChart data={topProducts} />
        </div>

        {/* Low stock */}
        <div className="rounded-2xl border bg-card shadow-sm">
          <div className="flex items-center justify-between border-b px-5 py-4">
            <h2 className="flex items-center gap-2 font-semibold">
              <AlertTriangle className="h-5 w-5 text-warning" />
              Low Stock
            </h2>
            <Button asChild variant="ghost" size="sm">
              <Link href="/admin/inventory">Manage</Link>
            </Button>
          </div>
          <div className="divide-y">
            {lowStock.length === 0 ? (
              <p className="p-5 text-sm text-muted-foreground">All stocked up!</p>
            ) : (
              lowStock.map((inv) => (
                <div key={inv.id} className="flex items-center gap-3 px-5 py-3">
                  <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-muted">
                    <ProductImage src={inv.product.image} alt={inv.product.name} fill className="object-cover" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{inv.product.name}</p>
                    <p className="text-xs text-muted-foreground">Stock: {inv.stock}</p>
                  </div>
                  <Badge variant="destructive">{inv.stock} left</Badge>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Recent orders */}
      <div className="rounded-2xl border bg-card shadow-sm">
        <div className="flex items-center justify-between border-b px-5 py-4">
          <h2 className="flex items-center gap-2 font-semibold">
            <ShoppingCart className="h-5 w-5 text-primary" />
            Recent Orders
          </h2>
          <Button asChild variant="ghost" size="sm">
            <Link href="/admin/orders" className="inline-flex items-center gap-1">
              View all
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-xs text-muted-foreground">
                <th className="px-5 py-2.5 font-medium">Order</th>
                <th className="px-5 py-2.5 font-medium">Customer</th>
                <th className="px-5 py-2.5 font-medium">Date</th>
                <th className="px-5 py-2.5 font-medium">Items</th>
                <th className="px-5 py-2.5 font-medium">Total</th>
                <th className="px-5 py-2.5 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {recentOrders.map((order) => (
                <tr key={order.id} className="border-b last:border-0 hover:bg-muted/40">
                  <td className="px-5 py-3 font-semibold">
                    <Link href={`/admin/orders/${order.id}`} className="hover:text-primary">{order.orderNumber}</Link>
                  </td>
                  <td className="px-5 py-3">{order.user.name}</td>
                  <td className="px-5 py-3 text-muted-foreground">{formatDate(order.createdAt)}</td>
                  <td className="px-5 py-3">{order.items.length}</td>
                  <td className="px-5 py-3 font-semibold">{formatINR(order.total)}</td>
                  <td className="px-5 py-3">
                    <Badge variant={statusBadge(order.status).variant}>{statusBadge(order.status).label}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
