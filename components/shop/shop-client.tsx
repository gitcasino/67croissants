import { getProducts, getCategories } from "@/lib/services/products";
import { ProductCard, ProductCardSkeleton } from "@/components/products/product-card";
import { ShopToolbar } from "@/components/shop/shop-toolbar";
import { ShopFilters } from "@/components/shop/shop-filters";
import { EmptyState } from "@/components/ui/empty-state";
import { SearchX } from "lucide-react";

export async function ShopClient({ query }: { query: string }) {
  const params = new URLSearchParams(query);
  const categorySlug = params.get("category") || undefined;
  const search = params.get("q") || undefined;
  const sort = params.get("sort") || "featured";
  const price = params.get("price") || undefined;
  const minRating = params.get("rating") || undefined;
  const discounted = params.get("discounted") || undefined;
  const inStock = params.get("instock") || undefined;

  let priceMin: number | undefined;
  let priceMax: number | undefined;
  if (price && price.includes("-")) {
    const [min, max] = price.split("-");
    priceMin = min ? Number(min) : undefined;
    priceMax = max ? Number(max) : undefined;
  }

  const [products, categories] = await Promise.all([
    getProducts({
      categorySlug,
      search,
      sort,
      priceMin,
      priceMax,
      minRating: minRating ? Number(minRating) : undefined,
      discountedOnly: discounted === "1",
      inStockOnly: inStock === "1",
      activeOnly: true,
    }),
    getCategories(true),
  ]);

  const activeCount = [categorySlug, price, minRating, discounted, inStock].filter(Boolean).length;

  const totalCount = products.length;

  return (
    <div className="container py-6 lg:py-8">
      <div className="mb-6">
        <h1 className="font-display text-2xl font-bold tracking-tight">
          {categorySlug
            ? categories.find((c) => c.slug === categorySlug)?.name || "Shop"
            : search
            ? `Results for "${search}"`
            : "Shop All Products"}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {totalCount} {totalCount === 1 ? "product" : "products"} available
        </p>
      </div>

      <div className="lg:grid lg:grid-cols-[260px_1fr] lg:gap-8">
        {/* Desktop sidebar */}
        <aside className="hidden lg:block">
          <ShopFilters categories={categories} activeFilters={{ categorySlug, price, minRating, discounted, inStock }} />
        </aside>

        <div>
          <ShopToolbar
            totalCount={totalCount}
            sort={sort}
            query={query}
            categories={categories}
            activeFilters={{ categorySlug, price, minRating, discounted, inStock }}
            activeCount={activeCount}
          />

          {products.length === 0 ? (
            <EmptyState
              className="mt-6"
              icon={SearchX}
              title="No products found"
              description="Try adjusting your filters or search terms to find what you're looking for."
              actionLabel="Clear filters"
              actionHref="/shop"
            />
          ) : (
            <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
              {products.map((p, i) => (
                <ProductCard key={p.id} product={p} index={i} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function ShopSkeleton() {
  return (
    <div className="container py-8">
      <div className="mb-6 h-8 w-48 animate-pulse rounded bg-muted" />
      <div className="lg:grid lg:grid-cols-[260px_1fr] lg:gap-8">
        <aside className="hidden lg:block">
          <div className="space-y-3">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="h-10 animate-pulse rounded-lg bg-muted" />
            ))}
          </div>
        </aside>
        <div>
          <div className="h-10 animate-pulse rounded-lg bg-muted" />
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <ProductCardSkeleton key={i} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
