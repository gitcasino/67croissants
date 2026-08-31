"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  User,
  MapPin,
  ClipboardList,
  Heart,
  Settings,
  LogOut,
  ChevronRight,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useWishlistStore } from "@/store/wishlist-store";

export function AccountNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const wishCount = useWishlistStore((s) => s.items.length);

  const links = [
    { href: "/account", label: "Overview", icon: User, active: pathname === "/account" },
    { href: "/account/addresses", label: "Addresses", icon: MapPin, active: pathname === "/account/addresses" },
    { href: "/orders", label: "Orders", icon: ClipboardList, active: pathname === "/orders" || pathname.startsWith("/orders/") },
    { href: "/wishlist", label: "Wishlist", icon: Heart, active: pathname === "/wishlist", count: wishCount },
    { href: "/account/settings", label: "Settings", icon: Settings, active: pathname === "/account/settings" },
  ];

  return (
    <nav className="space-y-1">
      {links.map((link) => {
        const Icon = link.icon;
        return (
          <Link
            key={link.href}
            href={link.href}
            onClick={onNavigate}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
              link.active ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-muted"
            )}
          >
            <Icon className={cn("h-4 w-4", link.active ? "" : "text-muted-foreground")} />
            <span className="flex-1">{link.label}</span>
            {"count" in link && link.count! > 0 && (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1 text-xs font-bold text-white">
                {link.count}
              </span>
            )}
            <ChevronRight className={cn("h-4 w-4", link.active ? "" : "text-muted-foreground/50")} />
          </Link>
        );
      })}
    </nav>
  );
}
