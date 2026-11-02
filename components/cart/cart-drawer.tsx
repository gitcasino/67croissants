"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  ShoppingBag,
  Plus,
  Minus,
  Trash2,
  ArrowRight,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";
import { useCartStore } from "@/store/cart-store";
import { useCartDrawer } from "@/store/ui-store";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { EmptyState } from "@/components/ui/empty-state";
import { formatINR } from "@/lib/utils";
import { ProductImage } from "@/components/products/product-image";

export function CartDrawer() {
  const { cartOpen, setCartOpen } = useCartDrawer();
  const { items, updateQuantity, removeItem, subtotal } = useCartStore();
  const router = useRouter();

  const count = items.reduce((s, i) => s + i.quantity, 0);

  return (
    <Sheet open={cartOpen} onOpenChange={setCartOpen}>
      <SheetContent className="flex w-full flex-col p-0 sm:max-w-md">
        <SheetHeader className="border-b p-4 pr-12">
          <SheetTitle className="flex items-center gap-2">
            <ShoppingBag className="h-5 w-5 text-primary" />
            Your Cart
            {count > 0 && (
              <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
                {count} {count === 1 ? "item" : "items"}
              </span>
            )}
          </SheetTitle>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto p-4">
          {items.length === 0 ? (
            <EmptyState
              icon={ShoppingBag}
              title="Your cart is empty"
              description="Browse our fresh produce and add items to get started."
              actionLabel="Start Shopping"
              actionHref="/shop"
            />
          ) : (
            <ul className="space-y-4">
              {items.map((item) => {
                const lineTotal = item.product.price * item.quantity;
                return (
                  <li key={item.product.id} className="flex gap-3">
                    <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-muted">
                      <ProductImage
                        src={item.product.image}
                        alt={item.product.name}
                        fill
                        sizes="80px"
                        className="object-cover"
                      />
                    </div>
                    <div className="flex flex-1 flex-col">
                      <div className="flex justify-between gap-2">
                        <div>
                          <Link
                            href={`/product/${item.product.slug ?? item.product.id}`}
                            onClick={() => setCartOpen(false)}
                            className="text-sm font-semibold hover:text-primary"
                          >
                            {item.product.name}
                          </Link>
                          <p className="text-xs text-muted-foreground">{item.product.unit}</p>
                        </div>
                        <button
                          type="button"
                          aria-label="Remove item"
                          onClick={() => {
                            removeItem(item.product.id);
                            toast.success("Item removed");
                          }}
                          className="text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <div className="mt-auto flex items-center justify-between pt-2">
                        <div className="flex items-center rounded-lg border border-primary/30">
                          <button
                            type="button"
                            aria-label="Decrease"
                            onClick={() =>
                              item.quantity === 1
                                ? removeItem(item.product.id)
                                : updateQuantity(item.product.id, item.quantity - 1)
                            }
                            className="flex h-8 w-8 items-center justify-center text-primary hover:bg-primary/10"
                          >
                            {item.quantity === 1 ? <Trash2 className="h-3.5 w-3.5" /> : <Minus className="h-3.5 w-3.5" />}
                          </button>
                          <span className="w-8 text-center text-sm font-bold">{item.quantity}</span>
                          <button
                            type="button"
                            aria-label="Increase"
                            onClick={() => updateQuantity(item.product.id, item.quantity + 1)}
                            className="flex h-8 w-8 items-center justify-center text-primary hover:bg-primary/10"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <span className="text-sm font-bold">{formatINR(lineTotal)}</span>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {items.length > 0 && (
          <div className="border-t p-4">
            <div className="mb-1 flex justify-between text-sm">
              <span className="text-muted-foreground">Subtotal</span>
              <span className="font-semibold">{formatINR(subtotal())}</span>
            </div>
            <p className="mb-3 text-xs text-muted-foreground">
              Delivery &amp; taxes calculated at checkout
            </p>
            <Separator className="mb-3" />
            <Button
              className="w-full"
              size="lg"
              onClick={() => {
                setCartOpen(false);
                router.push("/checkout");
              }}
            >
              Checkout
              <ArrowRight className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              className="mt-2 w-full"
              onClick={() => {
                setCartOpen(false);
                router.push("/cart");
              }}
            >
              View full cart
            </Button>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
