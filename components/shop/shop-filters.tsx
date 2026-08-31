"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, useCallback } from "react";
import { SlidersHorizontal, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";

export type ActiveFilters = {
  categorySlug?: string;
  price?: string;
  minRating?: string;
  discounted?: string;
  inStock?: string;
};

const PRICE_RANGES = [
  { label: "Under ₹50", value: "0-50" },
  { label: "₹50 - ₹100", value: "50-100" },
  { label: "₹100 - ₹200", value: "100-200" },
  { label: "₹200 - ₹500", value: "200-500" },
  { label: "Above ₹500", value: "500-99999" },
];

const RATINGS = [
  { label: "4.5 & above", value: "4.5" },
  { label: "4.0 & above", value: "4" },
  { label: "3.5 & above", value: "3.5" },
];

export function buildUrl(
  base: Record<string, string | undefined>,
  key: string,
  value: string | undefined
) {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(base)) {
    if (v) params.set(k, v);
  }
  if (value) params.set(key, value);
  else params.delete(key);
  const qs = params.toString();
  return qs ? `/shop?${qs}` : "/shop";
}

export function ShopFilters({
  categories,
  activeFilters,
  onNavigate,
  onClose,
}: {
  categories: { id: string; slug: string; name: string }[];
  activeFilters: ActiveFilters;
  onNavigate?: (href: string) => void;
  onClose?: () => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const navigate = useCallback(
    (href: string) => {
      if (onNavigate) {
        onNavigate(href);
      } else {
        startTransition(() => router.push(href));
      }
    },
    [router, onNavigate]
  );

  const setFilter = (key: string, value?: string) => {
    const href = buildUrl({ ...activeFilters, categorySlug: undefined }, key, value);
    navigate(href);
    onClose?.();
  };

  const toggleCategory = (slug: string) => {
    const base: Record<string, string | undefined> = {
      ...activeFilters,
    };
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(base)) {
      if (v && k !== "category") params.set(k, v);
    }
    params.set("category", slug);
    const href = `/shop?${params.toString()}`;
    navigate(href);
    onClose?.();
  };

  const clearAll = () => {
    if (onNavigate || onClose) {
      onNavigate?.("/shop");
      onClose?.();
    } else {
      startTransition(() => router.push("/shop"));
    }
  };

  return (
    <div className={cn("space-y-6", pending && "opacity-60")}>
      <FilterGroup title="Category">
        <div className="space-y-2">
          <CategoryCheck
            label="All"
            checked={!activeFilters.categorySlug}
            onCheck={() => setFilter("category", undefined)}
          />
          {categories.map((cat) => (
            <CategoryCheck
              key={cat.id}
              label={cat.name}
              checked={activeFilters.categorySlug === cat.slug}
              onCheck={() => toggleCategory(cat.slug)}
            />
          ))}
        </div>
      </FilterGroup>

      <FilterGroup title="Price">
        <div className="space-y-2">
          {PRICE_RANGES.map((r) => (
            <CheckRow
              key={r.value}
              label={r.label}
              checked={activeFilters.price === r.value}
              onCheck={() => setFilter("price", activeFilters.price === r.value ? undefined : r.value)}
            />
          ))}
        </div>
      </FilterGroup>

      <FilterGroup title="Rating">
        <div className="space-y-2">
          {RATINGS.map((r) => (
            <CheckRow
              key={r.value}
              label={r.label}
              checked={activeFilters.minRating === r.value}
              onCheck={() => setFilter("rating", activeFilters.minRating === r.value ? undefined : r.value)}
            />
          ))}
        </div>
      </FilterGroup>

      <FilterGroup title="More">
        <div className="space-y-2">
          <CheckRow
            label="Discounted items only"
            checked={activeFilters.discounted === "1"}
            onCheck={() => setFilter("discounted", activeFilters.discounted === "1" ? undefined : "1")}
          />
          <CheckRow
            label="In stock only"
            checked={activeFilters.inStock === "1"}
            onCheck={() => setFilter("instock", activeFilters.inStock === "1" ? undefined : "1")}
          />
        </div>
      </FilterGroup>

      <Button variant="outline" className="w-full" onClick={clearAll}>
        <X className="h-4 w-4" />
        Clear All
      </Button>
    </div>
  );
}

function FilterGroup({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <h3 className="mb-3 text-sm font-semibold">{title}</h3>
      {children}
    </div>
  );
}

function CategoryCheck({
  label,
  checked,
  onCheck,
}: {
  label: string;
  checked: boolean;
  onCheck: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onCheck}
      className="flex w-full items-center gap-2 rounded-md px-1 py-1 text-left text-sm text-foreground hover:bg-muted"
    >
      <span
        className={cn(
          "flex h-4 w-4 shrink-0 items-center justify-center rounded border",
          checked ? "border-primary bg-primary text-primary-foreground" : "border-input bg-background"
        )}
      >
        {checked && <span className="text-xs leading-none">✓</span>}
      </span>
      <span className="line-clamp-1">{label}</span>
    </button>
  );
}

function CheckRow({
  label,
  checked,
  onCheck,
}: {
  label: string;
  checked: boolean;
  onCheck: () => void;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2 rounded-md px-1 py-1 text-sm hover:bg-muted">
      <Checkbox checked={checked} onCheckedChange={() => onCheck()} />
      <span>{label}</span>
    </label>
  );
}
