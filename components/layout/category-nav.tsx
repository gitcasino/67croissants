"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChefHat, Soup, Milk, Croissant, Beef, CupSoda, Cookie, Sunrise, Box, Wheat, ShieldPlus, SprayCan } from "lucide-react";
import { cn } from "@/lib/utils";

const CATEGORIES = [
  { slug: "fruits", label: "Fruits", icon: Soup },
  { slug: "vegetables", label: "Vegetables", icon: ChefHat },
  { slug: "dairy", label: "Dairy & Eggs", icon: Milk },
  { slug: "bakery", label: "Bakery", icon: Croissant },
  { slug: "meat-seafood", label: "Meat", icon: Beef },
  { slug: "beverages", label: "Beverages", icon: CupSoda },
  { slug: "snacks", label: "Snacks", icon: Cookie },
  { slug: "breakfast", label: "Breakfast", icon: Sunrise },
  { slug: "pantry", label: "Pantry", icon: Box },
  { slug: "personal-care", label: "Personal Care", icon: ShieldPlus },
  { slug: "household", label: "Household", icon: SprayCan },
];

export function CategoryNav() {
  const pathname = usePathname();
  const isShop = pathname.startsWith("/category/");

  return (
    <nav className="hidden border-t bg-white lg:block" aria-label="Categories">
      <div className="container">
        <div className="no-scrollbar flex items-center gap-1 overflow-x-auto py-2">
          <Link
            href="/shop"
            className={cn(
              "flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors",
              pathname === "/shop" || isShop ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-muted"
            )}
          >
            <Wheat className="h-4 w-4" />
            All Products
          </Link>
          {CATEGORIES.map((cat) => {
            const active = pathname === `/category/${cat.slug}`;
            const Icon = cat.icon;
            return (
              <Link
                key={cat.slug}
                href={`/category/${cat.slug}`}
                className={cn(
                  "flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors",
                  active ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-muted"
                )}
              >
                <Icon className="h-4 w-4" />
                {cat.label}
              </Link>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
