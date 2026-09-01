import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ClipboardList,
  MapPin,
  Heart,
  CreditCard,
  ChevronRight,
  TrendingUp,
  Package,
} from "lucide-react";
import { prisma } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { statusBadge } from "@/lib/order-status";
import { formatINR, formatDate } from "@/lib/utils";

export const metadata = { title: "My Account" };

export default async function AccountPage() {
  const user = await requireAuth();
  if (!user) redirect("/login");

  const [orders, addressCount, wishlistCount] = await Promise.all([
    prisma.order.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 4,
      include: { items: true },
    }),
    prisma.address.count({ where: { userId: user.id } }),
    prisma.wishlist.findFirst({
      where: { userId: user.id },
      select: { _count: { select: { items: true } } },
    }),
  ]);

  const totalSpent = orders.reduce((sum, o) => sum + o.total, 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight">
          Hello, {user.name.split(" ")[0]}! 👋
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Welcome back to your 67Croissants account
        </p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard icon={Package} label="Orders" value={String(orders.length)} href="/orders" />
        <StatCard icon={MapPin} label="Addresses" value={String(addressCount)} href="/account/addresses" />
        <StatCard icon={Heart} label="Wishlist" value={String(wishlistCount?._count.items ?? 0)} href="/wishlist" />
        <StatCard icon={TrendingUp} label="Total spent" value={formatINR(totalSpent)} href="/orders" />
      </div>

      {/* Recent orders */}
      <div className="rounded-2xl border bg-card">
        <div className="flex items-center justify-between border-b px-5 py-4">
          <h2 className="flex items-center gap-2 font-semibold">
            <ClipboardList className="h-5 w-5 text-primary" />
            Recent Orders
          </h2>
          <Link href="/orders" className="flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
            View all
            <ChevronRight className="h-4 w-4" />
          </Link>
        </div>
        {orders.length === 0 ? (
          <div className="p-6 text-center">
            <p className="text-sm text-muted-foreground">You haven&apos;t placed any orders yet.</p>
            <Button asChild className="mt-3" size="sm">
              <Link href="/shop">Start shopping</Link>
            </Button>
          </div>
        ) : (
          <div className="divide-y">
            {orders.map((order) => (
              <Link key={order.id} href={`/orders/${order.id}`} className="flex items-center justify-between gap-3 px-5 py-3.5 hover:bg-muted/40">
                <div>
                  <p className="text-sm font-semibold">{order.orderNumber}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatDate(order.createdAt)} · {order.items.length} items
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <Badge variant={statusBadge(order.status).variant}>
                    {statusBadge(order.status).label}
                  </Badge>
                  <span className="text-sm font-bold">{formatINR(order.total)}</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* Account details */}
      <div className="rounded-2xl border bg-card p-5">
        <h2 className="text-sm font-semibold text-muted-foreground">Account Details</h2>
        <div className="mt-3 space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Name</span>
            <span className="font-medium">{user.name}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Email</span>
            <span className="font-medium">{user.email}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Phone</span>
            <span className="font-medium">{user.phone || "Not provided"}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Member since</span>
            <span className="font-medium">{formatDate(user.createdAt)}</span>
          </div>
        </div>
        <div className="mt-4 flex gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href="/account/settings">Edit profile</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}

function StatCard({ icon: Icon, label, value, href }: { icon: any; label: string; value: string; href: string }) {
  return (
    <Link href={href} className="rounded-2xl border bg-card p-4 shadow-sm transition-all hover:shadow-md">
      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
        <Icon className="h-4.5 w-4.5" />
      </span>
      <p className="mt-3 text-xl font-extrabold">{value}</p>
      <p className="text-xs text-muted-foreground">{label}</p>
    </Link>
  );
}
