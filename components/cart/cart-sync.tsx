"use client";

import { useEffect } from "react";
import type { CartLine } from "@/types";
import { mergeCartQuantities } from "@/lib/cart";
import { useCartStore } from "@/store/cart-store";

let activeMerge: {
  userId: string;
  promise: Promise<CartLine[]>;
} | null = null;

export function CartSync({ userId }: { userId: string | null }) {
  useEffect(() => {
    let cancelled = false;

    const sync = async () => {
      const local = useCartStore.getState();

      if (!userId) {
        if (local.ownerId !== null) {
          useCartStore.getState().resetCart();
        } else {
          useCartStore.getState().setReady(true);
        }
        return;
      }

      const shouldMergeGuestCart =
        local.ownerId === null && local.items.length > 0;

      try {
        const res = await fetch("/api/cart", { cache: "no-store" });
        if (!res.ok) {
          if (!cancelled) useCartStore.getState().setReady(true);
          return;
        }

        const data = await res.json();
        let serverItems: CartLine[] = Array.isArray(data.items) ? data.items : [];

        const current = useCartStore.getState();
        if (
          shouldMergeGuestCart &&
          current.ownerId === null &&
          current.items.length > 0
        ) {
          const guestItems = current.items.map((line) => ({
            productId: line.product.id,
            quantity: line.quantity,
          }));

          let mergePromise: Promise<CartLine[]> | null =
            activeMerge?.userId === userId ? activeMerge.promise : null;

          if (!mergePromise) {
            const baseItems = serverItems;
            mergePromise = (async () => {
              const merge = await fetch("/api/cart/merge", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ items: guestItems }),
              }).catch(() => null);

              if (merge?.ok) {
                const mergedData = await merge.json().catch(() => null);
                if (Array.isArray(mergedData?.items)) {
                  return mergedData.items as CartLine[];
                }
              }

              const products = new Map(
                [...baseItems, ...current.items].map((line) => [
                  line.product.id,
                  line.product,
                ])
              );
              return mergeCartQuantities(
                baseItems.map((line) => ({
                  productId: line.product.id,
                  quantity: line.quantity,
                })),
                guestItems
              ).flatMap((line) => {
                const product = products.get(line.productId);
                return product ? [{ product, quantity: line.quantity }] : [];
              });
            })();

            const promise = mergePromise;
            activeMerge = { userId, promise };
            void promise.then(
              () => {
                if (activeMerge?.promise === promise) activeMerge = null;
              },
              () => {
                if (activeMerge?.promise === promise) activeMerge = null;
              }
            );
          }

          serverItems = await mergePromise;
        }

        if (!cancelled) {
          useCartStore.getState().setServerItems(serverItems, userId);
        }
      } catch {
        if (!cancelled) useCartStore.getState().setReady(true);
      }
    };

    void sync();

    return () => {
      cancelled = true;
    };
  }, [userId]);

  return null;
}
