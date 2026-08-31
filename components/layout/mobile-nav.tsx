"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { Search } from "lucide-react";
import { Logo } from "@/components/layout/logo";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import type { NavUser } from "@/components/layout/navbar";

export function MobileNav({
  open,
  onOpenChange,
  user,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user: NavUser | null;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [search, setSearch] = useState("");

  const links = [
    { href: "/", label: "Home" },
    { href: "/shop", label: "Shop All" },
    { href: "/categories", label: "Categories" },
    { href: "/wishlist", label: "Wishlist" },
    { href: "/orders", label: "My Orders" },
    { href: user ? "/account" : "/login", label: user ? "My Account" : "Login" },
  ];

  const initials = user?.name
    ? user.name.split(" ").map((n) => n[0]).slice(0, 2).join("").toUpperCase()
    : "";

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="left" className="w-[85%] max-w-xs p-0">
        <SheetHeader className="border-b p-4 pr-12">
          <SheetTitle>
            <Logo showTagline={false} />
          </SheetTitle>
        </SheetHeader>
        <div className="p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (search.trim()) {
                onOpenChange(false);
                router.push(`/search?q=${encodeURIComponent(search.trim())}`);
              }
            }}
            className="relative mb-4"
          >
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search products..."
              className="pl-9"
            />
          </form>
          <nav className="space-y-1">
            {links.map((link) => {
              const active = pathname === link.href;
              return (
                <Link
                  key={link.href + link.label}
                  href={link.href}
                  onClick={() => onOpenChange(false)}
                  className={`flex items-center rounded-lg px-3 py-2.5 text-sm font-medium ${
                    active ? "bg-primary/10 text-primary" : "hover:bg-muted"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>
          {user && (
            <div className="mt-4 flex items-center gap-2 border-t pt-4">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                {initials}
              </span>
              <div className="text-sm">
                <p className="font-semibold">{user.name}</p>
                <p className="text-xs text-muted-foreground">Signed in</p>
              </div>
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
