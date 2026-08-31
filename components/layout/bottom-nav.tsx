"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, ShoppingBag, Heart, ShoppingCart, User } from "lucide-react";
import { useCartStore } from "@/store/cart-store";
import { useWishlistStore } from "@/store/wishlist-store";
import { useCartDrawer } from "@/store/ui-store";
import { cn } from "@/lib/utils";

export function BottomNav() {
  const pathname = usePathname();
  const itemCount = useCartStore((s) => s.items.reduce((sum, i) => sum + i.quantity, 0));
  const wishCount = useWishlistStore((s) => s.items.length);
  const { setCartOpen } = useCartDrawer();

  const items = [
    { href: "/", label: "Home", icon: Home, active: pathname === "/" },
    { href: "/shop", label: "Shop", icon: ShoppingBag, active: pathname === "/shop" || pathname.startsWith("/category") },
    { href: "/wishlist", label: "Wishlist", icon: Heart, active: pathname === "/wishlist", badge: wishCount, badgeColor: "bg-rose-500" },
    { href: "/cart", label: "Cart", icon: ShoppingCart, active: pathname === "/cart", badge: itemCount, onCart: true },
    { href: "/account", label: "Account", icon: User, active: pathname === "/account" || pathname.startsWith("/orders") },
  ];

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 backdrop-blur lg:hidden"
      aria-label="Bottom navigation"
    >
      <div className="flex items-stretch justify-around">
        {items.map((item) => {
          const Icon = item.icon;
          const isCart = item.href === "/cart";
          const content = (
            <>
              <span className="relative">
                <Icon className={cn("h-5 w-5", item.active ? "text-primary" : "text-muted-foreground")} />
                {(item.badge ?? 0) > 0 && (
                  <span
                    className={cn(
                      "absolute -right-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-bold text-white",
                      item.badgeColor ?? "bg-amber-400 text-amber-950"
                    )}
                  >
                    {item.badge}
                  </span>
                )}
              </span>
              <span className={cn("text-[11px] font-medium", item.active ? "text-primary" : "text-muted-foreground")}>
                {item.label}
              </span>
            </>
          );
          return (
            <Link
              key={item.href + item.label}
              href={item.href}
              onClick={
                isCart
                  ? (e) => {
                      e.preventDefault();
                      setCartOpen(true);
                    }
                  : undefined
              }
              className={cn(
                "flex flex-1 flex-col items-center gap-1 py-2.5 transition-colors",
                item.active && "bg-primary/5"
              )}
              aria-label={item.label}
            >
              {content}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
