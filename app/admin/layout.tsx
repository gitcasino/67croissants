import { redirect } from "next/navigation";
import Link from "next/link";
import {
  LayoutDashboard,
  Package,
  FolderTree,
  Boxes,
  ShoppingCart,
  Users,
  BadgePercent,
  Gift,
  Truck,
  BarChart3,
  Settings,
  Home,
  LogOut,
  Store,
} from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { AdminNav } from "@/components/admin/admin-nav";
import { AdminMobileNav } from "@/components/admin/admin-mobile-nav";

export const metadata = { title: "67Croissants Admin" };

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const admin = await requireAdmin();
  if (!admin) redirect("/login");

  return (
    <div className="flex min-h-screen bg-muted/30">
      <AdminMobileNav />
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r bg-background lg:flex">
        <Link href="/" className="flex items-center gap-2 border-b px-6 py-5">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Store className="h-5 w-5" />
          </span>
          <div>
            <p className="font-display text-lg font-bold leading-none">67Croissants</p>
            <p className="text-xs text-muted-foreground">Admin Panel</p>
          </div>
        </Link>
        <div className="no-scrollbar flex-1 overflow-y-auto p-4">
          <AdminNav />
        </div>
        <div className="border-t p-4">
          <div className="flex items-center gap-3 rounded-lg bg-muted/60 px-3 py-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
              {admin.name.split(" ").map((n) => n[0]).slice(0, 2).join("").toUpperCase()}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{admin.name}</p>
              <p className="truncate text-xs text-muted-foreground">Administrator</p>
            </div>
          </div>
        </div>
      </aside>
      <div className="flex-1 pl-0 lg:pl-64">
        <div className="min-h-screen">
          <header className="sticky top-0 z-30 hidden h-16 items-center justify-between border-b bg-background/80 px-6 backdrop-blur lg:flex">
            <div>
              <nav className="flex items-center gap-1 text-sm text-muted-foreground">
                <Link href="/" className="inline-flex items-center gap-1 hover:text-foreground">
                  <Home className="h-4 w-4" />
                  Storefront
                </Link>
              </nav>
            </div>
            <Link href="/" className="inline-flex items-center gap-1.5 text-sm font-medium hover:text-primary">
              <LogOut className="h-4 w-4" />
              View Store
            </Link>
          </header>
          <main className="p-4 md:p-6 lg:p-8">{children}</main>
        </div>
      </div>
    </div>
  );
}
