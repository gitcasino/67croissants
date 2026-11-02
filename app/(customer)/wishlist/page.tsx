"use client";

import Link from "next/link";
import { Heart, ShoppingCart, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useWishlistStore } from "@/store/wishlist-store";
import { useCartStore } from "@/store/cart-store";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { Price } from "@/components/products/price";
import { ProductImage } from "@/components/products/product-image";
import { formatINR } from "@/lib/utils";

export default function WishlistPage() {
  const { items, remove, clear } = useWishlistStore();
  const { addItem } = useCartStore();

  return (
    <div className="container py-6 lg:py-10">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="flex items-center gap-2 font-display text-2xl font-bold tracking-tight sm:text-3xl">
            <Heart className="h-7 w-7 fill-rose-500 text-rose-500" />
            My Wishlist
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {items.length} {items.length === 1 ? "item" : "items"} saved
          </p>
        </div>
        {items.length > 0 && (
          <Button variant="ghost" className="text-muted-foreground hover:text-destructive" onClick={() => { clear(); toast.success("Wishlist cleared"); }}>
            <Trash2 className="h-4 w-4" />
            Clear all
          </Button>
        )}
      </div>

      {items.length === 0 ? (
        <EmptyState
          className="mt-8"
          icon={Heart}
          title="Your wishlist is empty"
          description="Save products you love and they'll appear here for easy access."
          actionLabel="Explore products"
          actionHref="/shop"
        />
      ) : (
        <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
          {items.map((item) => (
            <div
              key={item.id}
              className="group relative flex flex-col overflow-hidden rounded-xl border bg-card shadow-sm transition-all hover:shadow-md"
            >
              <button
                type="button"
                aria-label="Remove from wishlist"
                onClick={() => {
                  remove(item.id);
                  toast.success("Removed from wishlist");
                }}
                className="absolute right-2.5 top-2.5 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 shadow-sm"
              >
                <Trash2 className="h-4 w-4 text-muted-foreground hover:text-destructive" />
              </button>
              <Link
                href={`/product/${item.slug}`}
                className="relative aspect-square w-full overflow-hidden bg-muted"
              >
                <ProductImage
                  src={item.image}
                  alt={item.name}
                  fill
                  sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                  className="object-cover"
                />
              </Link>
              <div className="flex flex-1 flex-col gap-1 p-3">
                <Link href={`/product/${item.slug}`} className="hover:text-primary">
                  <h3 className="line-clamp-1 text-sm font-semibold">{item.name}</h3>
                </Link>
                <p className="text-xs text-muted-foreground">{item.unit}</p>
                <Price price={item.price} mrp={item.mrp} />
                <Button
                  size="sm"
                  className="mt-2 w-full"
                  onClick={() => {
                    addItem(item);
                    toast.success("Added to cart", { description: item.name });
                  }}
                >
                  <ShoppingCart className="h-4 w-4" />
                  Add to Cart
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
