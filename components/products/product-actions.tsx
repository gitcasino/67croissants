"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ShoppingCart, Heart, Minus, Plus, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useCartStore } from "@/store/cart-store";
import { useWishlistStore } from "@/store/wishlist-store";
import type { ProductWithInventory } from "@/lib/services/products";

export function ProductActions({
  product,
}: {
  product: ProductWithInventory;
}) {
  const router = useRouter();
  const { items, addItem, updateQuantity } = useCartStore();
  const wishlist = useWishlistStore();
  const [qty, setQty] = useState(1);
  const [wishLoading, setWishLoading] = useState(false);

  const cartItem = items.find((i) => i.product.id === product.id);
  const inWishlist = wishlist.has(product.id);

  const plain = {
    id: product.id,
    slug: product.slug,
    name: product.name,
    brand: product.brand,
    image: product.image,
    unit: product.unit,
    price: product.price,
    mrp: product.mrp,
  };

  const handleWishlist = () => {
    setWishLoading(true);
    setTimeout(() => {
      wishlist.toggle(plain);
      toast.success(inWishlist ? "Removed from wishlist" : "Added to wishlist");
      setWishLoading(false);
    }, 150);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4">
        <div className="flex items-center rounded-xl border border-input">
          <button
            type="button"
            aria-label="Decrease quantity"
            disabled={qty <= 1}
            onClick={() => setQty((q) => Math.max(1, q - 1))}
            className="flex h-11 w-11 items-center justify-center text-muted-foreground transition-colors hover:text-foreground disabled:opacity-40"
          >
            <Minus className="h-4 w-4" />
          </button>
          <span className="w-10 text-center text-lg font-bold">{qty}</span>
          <button
            type="button"
            aria-label="Increase quantity"
            onClick={() => setQty((q) => Math.min(99, q + 1))}
            className="flex h-11 w-11 items-center justify-center text-muted-foreground transition-colors hover:text-foreground"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>

        <Button
          variant="outline"
          size="icon"
          className="h-11 w-11"
          aria-label={inWishlist ? "Remove from wishlist" : "Add to wishlist"}
          onClick={handleWishlist}
        >
          {wishLoading ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : (
            <Heart
              className={`h-5 w-5 ${inWishlist ? "fill-rose-500 text-rose-500" : ""}`}
            />
          )}
        </Button>
      </div>

      {cartItem ? (
        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="outline"
            onClick={() => {
              if (cartItem.quantity === 1) {
                useCartStore.getState().removeItem(product.id);
                toast.success("Removed from cart");
              } else {
                updateQuantity(product.id, cartItem.quantity - 1);
              }
            }}
          >
            {cartItem.quantity === 1 ? "Remove" : "Decrease"}
          </Button>
          <span className="text-sm font-medium text-muted-foreground">
            In cart: <span className="font-bold text-foreground">{cartItem.quantity}</span>
          </span>
          <Button asChild variant="success" className="ml-auto">
            <a href="/checkout">Go to Checkout</a>
          </Button>
        </div>
      ) : (
        <Button
          size="lg"
          className="w-full sm:w-auto sm:min-w-[240px]"
          onClick={() => {
            addItem(plain, qty);
            toast.success("Added to cart", { description: product.name });
          }}
        >
          <ShoppingCart className="h-5 w-5" />
          Add to Cart — {formatQty(product.price * qty)}
        </Button>
      )}
    </div>
  );
}

function formatQty(n: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(n);
}
