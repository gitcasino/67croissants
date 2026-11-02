"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  ShoppingBag,
  Trash2,
  Minus,
  Plus,
  ArrowRight,
  Ticket,
  Truck,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { useCartStore } from "@/store/cart-store";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { EmptyState } from "@/components/ui/empty-state";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ProductImage } from "@/components/products/product-image";
import { formatINR } from "@/lib/utils";
import { FREE_DELIVERY_THRESHOLD, DELIVERY_FEES, calculateTax } from "@/lib/services/orders";

export default function CartPage() {
  const router = useRouter();
  const { items, updateQuantity, removeItem, clearCart, subtotal } = useCartStore();

  const subTotal = subtotal();
  const estimatedDelivery = subTotal >= FREE_DELIVERY_THRESHOLD ? 0 : DELIVERY_FEES.STANDARD;
  const tax = calculateTax(subTotal);
  const total = subTotal + estimatedDelivery + tax;

  const thresholdLeft = Math.max(0, FREE_DELIVERY_THRESHOLD - subTotal);

  return (
    <div className="container py-6 lg:py-10">
      <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
        Your Cart
      </h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Review the items in your cart before checking out
      </p>

      {items.length === 0 ? (
        <EmptyState
          className="mt-8"
          icon={ShoppingBag}
          title="Your cart is empty"
          description="Looks like you haven't added anything yet. Browse our fresh selection and add items to your cart."
          actionLabel="Start Shopping"
          actionHref="/shop"
        />
      ) : (
        <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px]">
          <div>
            <div className="space-y-3">
              {items.map((item) => {
                const lineTotal = item.product.price * item.quantity;
                return (
                  <div
                    key={item.product.id}
                    className="flex gap-4 rounded-xl border bg-card p-3 sm:p-4"
                  >
                    <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-lg bg-muted">
                      <ProductImage
                        src={item.product.image}
                        alt={item.product.name}
                        fill
                        sizes="96px"
                        className="object-cover"
                      />
                    </div>
                    <div className="flex flex-1 flex-col">
                      <div className="flex justify-between gap-3">
                        <div>
                          <Link
                            href={`/product/${item.product.slug ?? item.product.id}`}
                            className="text-sm font-semibold hover:text-primary sm:text-base"
                          >
                            {item.product.name}
                          </Link>
                          <p className="text-xs text-muted-foreground">
                            {item.product.brand} · {item.product.unit}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-bold">
                            {formatINR(lineTotal)}
                          </p>
                          {item.product.mrp > item.product.price && (
                            <p className="text-xs text-muted-foreground line-through">
                              {formatINR(item.product.mrp * item.quantity)}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="mt-auto flex items-center justify-between pt-3">
                        <div className="flex items-center rounded-lg border border-primary/30">
                          <button
                            type="button"
                            aria-label="Decrease"
                            onClick={() =>
                              item.quantity === 1
                                ? removeItem(item.product.id)
                                : updateQuantity(item.product.id, item.quantity - 1)
                            }
                            className="flex h-9 w-9 items-center justify-center text-primary hover:bg-primary/10"
                          >
                            {item.quantity === 1 ? <Trash2 className="h-4 w-4" /> : <Minus className="h-4 w-4" />}
                          </button>
                          <span className="w-9 text-center text-sm font-bold">{item.quantity}</span>
                          <button
                            type="button"
                            aria-label="Increase"
                            onClick={() => updateQuantity(item.product.id, item.quantity + 1)}
                            className="flex h-9 w-9 items-center justify-center text-primary hover:bg-primary/10"
                          >
                            <Plus className="h-4 w-4" />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            removeItem(item.product.id);
                            toast.success("Item removed");
                          }}
                          className="flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 className="h-4 w-4" />
                          Remove
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-4 flex items-center justify-between">
              <Button
                variant="ghost"
                onClick={() => {
                  clearCart();
                  toast.success("Cart cleared");
                }}
                className="text-muted-foreground hover:text-destructive"
              >
                <Trash2 className="h-4 w-4" />
                Clear all
              </Button>
              <Button variant="outline" asChild>
                <Link href="/shop">Continue shopping</Link>
              </Button>
            </div>
          </div>

          <div className="lg:sticky lg:top-28 lg:self-start">
            {thresholdLeft > 0 && (
              <div className="mb-4 rounded-xl bg-primary/5 p-3 text-sm">
                <p className="flex items-center gap-2 font-medium text-primary">
                  <Truck className="h-4 w-4" />
                  Add {formatINR(thresholdLeft)} more for free delivery
                </p>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-primary/10">
                  <div
                    className="h-full rounded-full bg-primary transition-all"
                    style={{
                      width: `${Math.min(100, (subTotal / FREE_DELIVERY_THRESHOLD) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            )}

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Order Summary</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <SummaryRow label="Subtotal" value={formatINR(subTotal)} />
                <SummaryRow
                  label="Delivery fee"
                  value={estimatedDelivery === 0 ? "FREE" : formatINR(estimatedDelivery)}
                  valueClass={estimatedDelivery === 0 ? "text-success" : undefined}
                />
                <SummaryRow
                  label="Taxes (est. 5%)"
                  value={formatINR(tax)}
                />
                <Separator />
                <div className="flex justify-between">
                  <span className="text-base font-bold">Total</span>
                  <span className="text-base font-extrabold">{formatINR(total)}</span>
                </div>
                <Button
                  size="lg"
                  className="w-full"
                  onClick={() => router.push("/checkout")}
                >
                  Proceed to Checkout
                  <ArrowRight className="h-4 w-4" />
                </Button>
                <div className="flex items-center justify-center gap-1.5 pt-1 text-xs text-muted-foreground">
                  <ShieldCheck className="h-3.5 w-3.5 text-success" />
                  Secure checkout · Easy returns
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}

function SummaryRow({
  label,
  value,
  valueClass,
}: {
  label: string;
  value: string;
  valueClass?: string;
}) {
  return (
    <div className="flex justify-between text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className={`font-semibold ${valueClass ?? ""}`}>{value}</span>
    </div>
  );
}
