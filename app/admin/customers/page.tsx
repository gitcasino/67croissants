import { Users } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { Badge } from "@/components/ui/badge";
import { formatDate, formatINR } from "@/lib/utils";

export const metadata = { title: "Customers | Admin" };

export default async function AdminCustomersPage() {
  await requireAdmin();

  const [customers, totals] = await Promise.all([
    prisma.user.findMany({
      where: { role: "CUSTOMER" },
      include: {
        _count: { select: { orders: true, addresses: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.order.groupBy({
      by: ["userId"],
      _sum: { total: true },
    }),
  ]);

  const spendMap = new Map<string, number>();
  totals.forEach((t) => spendMap.set(t.userId, t._sum.total ?? 0));

  const totalSpend = totals.reduce((sum, t) => sum + (t._sum.total ?? 0), 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight">Customers</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {customers.length} customers · Total spend {formatINR(totalSpend)}
        </p>
      </div>

      {customers.length === 0 ? (
        <div className="rounded-2xl border bg-card p-10 text-center text-sm text-muted-foreground">
          No customers yet.
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border bg-card shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-xs text-muted-foreground">
                  <th className="px-5 py-3 font-medium">Customer</th>
                  <th className="px-5 py-3 font-medium">Phone</th>
                  <th className="px-5 py-3 font-medium">Orders</th>
                  <th className="px-5 py-3 font-medium">Addresses</th>
                  <th className="px-5 py-3 font-medium">Total spend</th>
                  <th className="px-5 py-3 font-medium">Joined</th>
                  <th className="px-5 py-3 font-medium">Role</th>
                </tr>
              </thead>
              <tbody>
                {customers.map((c) => (
                  <tr key={c.id} className="border-b last:border-0 hover:bg-muted/40">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                          {c.name.split(" ").map((n) => n[0]).slice(0, 2).join("").toUpperCase()}
                        </span>
                        <div>
                          <p className="font-medium">{c.name}</p>
                          <p className="text-xs text-muted-foreground">{c.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3 text-muted-foreground">{c.phone || "—"}</td>
                    <td className="px-5 py-3">{c._count.orders}</td>
                    <td className="px-5 py-3">{c._count.addresses}</td>
                    <td className="px-5 py-3 font-semibold">{formatINR(spendMap.get(c.id) ?? 0)}</td>
                    <td className="px-5 py-3 text-muted-foreground">{formatDate(c.createdAt)}</td>
                    <td className="px-5 py-3">
                      <Badge variant={c.role === "ADMIN" ? "warning" : "secondary"}>{c.role}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
