"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { User, MapPin, ClipboardList, Heart, Settings } from "lucide-react";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/account", label: "Overview", icon: User },
  { href: "/account/addresses", label: "Addresses", icon: MapPin },
  { href: "/orders", label: "Orders", icon: ClipboardList },
  { href: "/wishlist", label: "Wishlist", icon: Heart },
  { href: "/account/settings", label: "Settings", icon: Settings },
];

export function AccountMobileNav() {
  const pathname = usePathname();

  return (
    <nav className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto py-1 lg:hidden" aria-label="Account navigation">
      {LINKS.map((link) => {
        const Icon = link.icon;
        const active =
          pathname === link.href ||
          (link.href === "/orders" && pathname.startsWith("/orders/"));
        return (
          <Link
            key={link.href + link.label}
            href={link.href}
            className={cn(
              "flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-medium transition-colors",
              active ? "bg-primary text-primary-foreground" : "bg-muted text-foreground hover:bg-muted/70"
            )}
          >
            <Icon className="h-4 w-4" />
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
