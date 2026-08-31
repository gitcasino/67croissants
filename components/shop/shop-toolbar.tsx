"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { SlidersHorizontal, ArrowUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { ShopFilters, type ActiveFilters } from "@/components/shop/shop-filters";

const SORT_OPTIONS = [
  { value: "featured", label: "Featured" },
  { value: "price-asc", label: "Price: Low to High" },
  { value: "price-desc", label: "Price: High to Low" },
  { value: "rating", label: "Rating" },
  { value: "newest", label: "Newest" },
];

export function ShopToolbar({
  totalCount,
  sort,
  query,
  categories,
  activeFilters,
  activeCount,
}: {
  totalCount: number;
  sort: string;
  query: string;
  categories: { id: string; slug: string; name: string }[];
  activeFilters: ActiveFilters;
  activeCount: number;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [filterOpen, setFilterOpen] = useState(false);

  const updateSort = (value: string) => {
    const params = new URLSearchParams(query);
    if (value && value !== "featured") params.set("sort", value);
    else params.delete("sort");
    const qs = params.toString();
    startTransition(() => router.push(qs ? `/shop?${qs}` : "/shop"));
  };

  return (
    <div className="flex items-center justify-between gap-3">
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          className="lg:hidden"
          onClick={() => setFilterOpen(true)}
          size="sm"
        >
          <SlidersHorizontal className="h-4 w-4" />
          Filters
          {activeCount > 0 && (
            <span className="ml-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-xs font-bold text-primary-foreground">
              {activeCount}
            </span>
          )}
        </Button>
        <span className="hidden text-sm text-muted-foreground md:inline">
          {totalCount} {totalCount === 1 ? "item" : "items"}
        </span>
      </div>

      <div className="flex items-center gap-2">
        <ArrowUpDown className="hidden h-4 w-4 text-muted-foreground sm:block" />
        <Select value={sort} onValueChange={updateSort}>
          <SelectTrigger className="w-auto gap-2 sm:w-[180px]">
            <SelectValue placeholder="Sort" />
          </SelectTrigger>
          <SelectContent>
            {SORT_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Sheet open={filterOpen} onOpenChange={setFilterOpen}>
        <SheetContent side="left" className="w-[85%] max-w-sm overflow-y-auto">
          <SheetHeader className="mb-4">
            <SheetTitle className="flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-primary" />
              Filter Products
            </SheetTitle>
          </SheetHeader>
          <ShopFilters
            categories={categories}
            activeFilters={activeFilters}
            onClose={() => setFilterOpen(false)}
            onNavigate={(href) => {
              setFilterOpen(false);
              startTransition(() => router.push(href));
            }}
          />
        </SheetContent>
      </Sheet>
    </div>
  );
}
