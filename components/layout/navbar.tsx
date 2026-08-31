"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, FormEvent } from "react";
import {
  Search,
  Heart,
  ShoppingCart,
  User,
  Menu,
  MapPin,
  ChevronDown,
  LogOut,
  LayoutDashboard,
  ClipboardList,
  MapPinned,
  Settings,
} from "lucide-react";
import { useCartStore } from "@/store/cart-store";
import { useWishlistStore } from "@/store/wishlist-store";
import { useCartDrawer, useMobileNav } from "@/store/ui-store";
import { Logo } from "@/components/layout/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { CategoryNav } from "@/components/layout/category-nav";
import { MobileNav } from "@/components/layout/mobile-nav";

export type NavUser = {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  role: "CUSTOMER" | "ADMIN";
};

export function Navbar({ user }: { user: NavUser | null }) {
  const pathname = usePathname();
  const router = useRouter();
  const itemCount = useCartStore((s) => s.items.reduce((sum, i) => sum + i.quantity, 0));
  const wishCount = useWishlistStore((s) => s.items.length);
  const { setCartOpen } = useCartDrawer();
  const { mobileNavOpen, setMobileNavOpen } = useMobileNav();
  const [search, setSearch] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);

  const onSearch = (e: FormEvent) => {
    e.preventDefault();
    if (search.trim()) {
      router.push(`/search?q=${encodeURIComponent(search.trim())}`);
    }
  };

  const doLogout = async () => {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      setMobileNavOpen(false);
      router.push("/");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  };

  const initials = user?.name
    ? user.name
        .split(" ")
        .map((n) => n[0])
        .slice(0, 2)
        .join("")
        .toUpperCase()
    : "";

  return (
    <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur">
      <div className="bg-fresh-dark text-white">
        <div className="container flex h-8 items-center justify-between text-xs">
          <span className="hidden items-center gap-1.5 sm:flex">
            <MapPin className="h-3 w-3 text-green-300" />
            Same-day delivery across Bengaluru
          </span>
          <span className="hidden items-center gap-4 md:flex">
            <span className="text-green-200">Freshness guaranteed</span>
            <span className="text-green-200">Easy returns</span>
            <span className="text-green-200">Secure checkout</span>
          </span>
          <span className="mx-auto text-green-100 sm:mx-0">
            Free delivery on orders above ₹499
          </span>
        </div>
      </div>

      <div className="container flex h-16 items-center gap-3 sm:gap-4">
        <button
          type="button"
          aria-label="Open menu"
          onClick={() => setMobileNavOpen(true)}
          className="flex h-10 w-10 items-center justify-center rounded-lg hover:bg-muted lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>

        <Logo className="shrink-0" showTagline={false} />

        <form onSubmit={onSearch} className="relative hidden flex-1 md:block">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search for fresh fruits, vegetables, dairy..."
            className="pl-9 pr-4"
          />
        </form>

        <div className="ml-auto flex items-center gap-1 sm:gap-1.5">
          <Link
            href="/wishlist"
            aria-label="Wishlist"
            className="relative flex h-10 w-10 items-center justify-center rounded-lg hover:bg-muted"
          >
            <Heart className="h-5 w-5" />
            {wishCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                {wishCount}
              </span>
            )}
          </Link>

          {user ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="flex h-10 items-center gap-1.5 rounded-lg px-1.5 hover:bg-muted sm:px-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                    {initials}
                  </span>
                  <ChevronDown className="hidden h-4 w-4 text-muted-foreground sm:block" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <div className="px-2 py-1.5">
                  <p className="truncate text-sm font-semibold">{user.name}</p>
                  <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                </div>
                <DropdownMenuSeparator />
                {user.role === "ADMIN" && (
                  <>
                    <DropdownMenuItem asChild>
                      <Link href="/admin">
                        <LayoutDashboard className="h-4 w-4" />
                        Admin Dashboard
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                  </>
                )}
                <DropdownMenuItem asChild>
                  <Link href="/account">
                    <User className="h-4 w-4" />
                    My Account
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/orders">
                    <ClipboardList className="h-4 w-4" />
                    My Orders
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/account/addresses">
                    <MapPinned className="h-4 w-4" />
                    Addresses
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/account/settings">
                    <Settings className="h-4 w-4" />
                    Settings
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={(e) => e.preventDefault()} onClick={doLogout} disabled={loggingOut}>
                  <LogOut className="h-4 w-4" />
                  {loggingOut ? "Logging out..." : "Logout"}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <Link
              href="/login"
              className="hidden items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium hover:bg-muted sm:flex"
            >
              <User className="h-4 w-4" />
              Login
            </Link>
          )}

          <Button asChild variant="default" className="relative h-10 gap-1.5 px-3">
            <Link href="/cart" aria-label="Cart" onClick={(e) => { e.preventDefault(); setCartOpen(true); }}>
              <ShoppingCart className="h-5 w-5" />
              <span className="hidden text-sm font-semibold sm:inline">Cart</span>
              {itemCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-400 px-1 text-xs font-bold text-amber-950">
                  {itemCount}
                </span>
              )}
            </Link>
          </Button>
        </div>
      </div>

      <CategoryNav />

      <MobileNav open={mobileNavOpen} onOpenChange={setMobileNavOpen} user={user} />
    </header>
  );
}
