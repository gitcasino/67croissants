"use client";

import Link from "next/link";
import Image from "next/image";
import { useState } from "react";
import { Heart, Plus, Minus, ShoppingCart, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { useCartStore } from "@/store/cart-store";
import { useWishlistStore } from "@/store/wishlist-store";
import { StarRating } from "@/components/products/star-rating";
import { Price } from "@/components/products/price";
import { ProductImage } from "@/components/products/product-image";
import type { ProductWithInventory } from "@/lib/services/products";

interface Props {
  product: ProductWithInventory;
  className?: string;
  index?: number;
}

function toPlain(product: ProductWithInventory) {
  return {
    id: product.id,
    slug: product.slug,
    name: product.name,
    brand: product.brand,
    image: product.image,
    unit: product.unit,
    price: product.price,
    mrp: product.mrp,
    categorySlug: product.category?.slug,
  };
}

export function ProductCard({ product, className, index = 0 }: Props) {
  const { items, addItem, updateQuantity, removeItem } = useCartStore();
  const wishlist = useWishlistStore();
  const [wishAdding, setWishAdding] = useState(false);

  const cartItem = items.find((i) => i.product.id === product.id);
  const inWishlist = wishlist.has(product.id);
  const inStock = (product.inventory?.stock ?? 0) > 0;

  const handleWishlist = () => {
    setWishAdding(true);
    setTimeout(() => {
      wishlist.toggle(toPlain(product));
      toast.success(inWishlist ? "Removed from wishlist" : "Added to wishlist", {
        description: product.name,
      });
      setWishAdding(false);
    }, 150);
  };

  return (
    <Link
      href={`/product/${product.slug}`}
      className={cn(
        "group relative flex flex-col overflow-hidden rounded-xl border bg-card shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className
      )}
      style={{ animationDelay: `${index * 30}ms` }}
    >
      <button
        type="button"
        aria-label={inWishlist ? "Remove from wishlist" : "Add to wishlist"}
        onClick={(e) => {
          e.preventDefault();
          handleWishlist();
        }}
        className={cn(
          "absolute right-2.5 top-2.5 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 shadow-sm backdrop-blur transition-all hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          inWishlist && "bg-rose-50"
        )}
      >
        {wishAdding ? (
          <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
        ) : (
          <Heart
            className={cn(
              "h-4 w-4 transition-colors",
              inWishlist ? "fill-rose-500 text-rose-500" : "text-muted-foreground group-hover:text-rose-500"
            )}
          />
        )}
      </button>

      <div className="relative aspect-square w-full overflow-hidden bg-muted">
        {product.discountPct > 0 && (
          <Badge variant="discount" className="absolute left-2.5 top-2.5 z-10">
            {product.discountPct}% OFF
          </Badge>
        )}
        <ProductImage
          src={product.image}
          alt={product.name}
          className="object-cover transition-transform duration-300 group-hover:scale-105"
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
        />
        {!inStock && (
          <div className="absolute inset-0 flex items-center justify-center bg-background/70 backdrop-blur-[1px]">
            <Badge variant="muted" className="text-sm">Out of stock</Badge>
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-1 p-3">
        <p className="text-xs font-medium text-muted-foreground">{product.brand}</p>
        <h3 className="line-clamp-1 text-sm font-semibold text-foreground">
          {product.name}
        </h3>
        <p className="text-xs text-muted-foreground">{product.unit}</p>

        {product.rating > 0 && (
          <StarRating rating={product.rating} count={product.ratingCount} />
        )}

        <div className="mt-auto flex items-end justify-between gap-2 pt-2">
          <Price price={product.price} mrp={product.mrp} />
        </div>

        <div className="mt-2">
          {!inStock ? (
            <div className="flex h-9 w-full items-center justify-center rounded-lg bg-muted text-xs font-medium text-muted-foreground">
              Unavailable
            </div>
          ) : cartItem ? (
            <div
              className="flex h-9 items-center justify-between rounded-lg border border-primary bg-primary/5 px-1"
              onClick={(e) => e.preventDefault()}
            >
              <button
                type="button"
                aria-label="Decrease quantity"
                onClick={() =>
                  cartItem.quantity === 1
                    ? removeItem(cartItem.product.id)
                    : updateQuantity(cartItem.product.id, cartItem.quantity - 1)
                }
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-primary transition-colors hover:bg-primary/10 disabled:opacity-50"
              >
                {cartItem.quantity === 1 ? (
                  <TrashIcon />
                ) : (
                  <Minus className="h-4 w-4" />
                )}
              </button>
              <span className="text-sm font-bold text-primary">
                {cartItem.quantity}
              </span>
              <button
                type="button"
                aria-label="Increase quantity"
                onClick={() =>
                  updateQuantity(cartItem.product.id, cartItem.quantity + 1)
                }
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-primary transition-colors hover:bg-primary/10"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                addItem(toPlain(product));
                toast.success("Added to cart", { description: product.name });
              }}
              className="flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-primary text-xs font-semibold text-primary-foreground shadow-sm transition-all hover:bg-primary/90 active:scale-[0.98]"
            >
              <ShoppingCart className="h-4 w-4" />
              ADD
            </button>
          )}
        </div>
      </div>
    </Link>
  );
}

function TrashIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 6h18" />
      <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
      <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
    </svg>
  );
}

export function ProductCardSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn("flex flex-col overflow-hidden rounded-xl border bg-card", className)}>
      <div className="aspect-square animate-pulse bg-muted" />
      <div className="flex flex-1 flex-col gap-2 p-3">
        <div className="h-3 w-1/3 animate-pulse rounded bg-muted" />
        <div className="h-4 w-4/5 animate-pulse rounded bg-muted" />
        <div className="h-3 w-1/2 animate-pulse rounded bg-muted" />
        <div className="h-3 w-2/3 animate-pulse rounded bg-muted" />
        <div className="mt-2 h-9 w-full animate-pulse rounded-lg bg-muted" />
      </div>
    </div>
  );
}
