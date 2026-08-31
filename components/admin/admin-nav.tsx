"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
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
} from "lucide-react";
import { cn } from "@/lib/utils";

const NAV = [
  {
    section: "Overview",
    items: [{ href: "/admin", label: "Dashboard", icon: LayoutDashboard, match: (p: string) => p === "/admin" }],
  },
  {
    section: "Catalog",
    items: [
      { href: "/admin/products", label: "Products", icon: Package, match: (p: string) => p.startsWith("/admin/products") },
      { href: "/admin/categories", label: "Categories", icon: FolderTree, match: (p: string) => p.startsWith("/admin/categories") },
      { href: "/admin/inventory", label: "Inventory", icon: Boxes, match: (p: string) => p.startsWith("/admin/inventory") },
    ],
  },
  {
    section: "Sales",
    items: [
      { href: "/admin/orders", label: "Orders", icon: ShoppingCart, match: (p: string) => p.startsWith("/admin/orders") },
      { href: "/admin/customers", label: "Customers", icon: Users, match: (p: string) => p.startsWith("/admin/customers") },
      { href: "/admin/coupons", label: "Coupons", icon: BadgePercent, match: (p: string) => p.startsWith("/admin/coupons") },
      { href: "/admin/offers", label: "Offers & Promos", icon: Gift, match: (p: string) => p.startsWith("/admin/offers") },
      { href: "/admin/delivery", label: "Delivery", icon: Truck, match: (p: string) => p.startsWith("/admin/delivery") },
    ],
  },
  {
    section: "Insights & Config",
    items: [
      { href: "/admin/reports", label: "Reports", icon: BarChart3, match: (p: string) => p.startsWith("/admin/reports") },
      { href: "/admin/settings", label: "Settings", icon: Settings, match: (p: string) => p.startsWith("/admin/settings") },
    ],
  },
];

export function AdminNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();

  return (
    <nav className="space-y-5">
      {NAV.map((section) => (
        <div key={section.section}>
          <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            {section.section}
          </p>
          <div className="space-y-0.5">
            {section.items.map((item) => {
              const Icon = item.icon;
              const active = item.match(pathname);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onNavigate}
                  className={cn(
                    "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                    active ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-muted"
                  )}
                >
                  <Icon className={cn("h-4 w-4", active ? "" : "text-muted-foreground")} />
                  {item.label}
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );
}
