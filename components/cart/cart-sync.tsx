"use client";

import { useEffect } from "react";
import type { CartLine } from "@/types";
import { mergeCartQuantities } from "@/lib/cart";
import { useCartStore } from "@/store/cart-store";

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
          const merged = mergeCartQuantities(
            serverItems.map((line) => ({
              productId: line.product.id,
              quantity: line.quantity,
            })),
            current.items.map((line) => ({
              productId: line.product.id,
              quantity: line.quantity,
            }))
          );

          const put = await fetch("/api/cart", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ items: merged }),
          });

          if (put.ok) {
            const mergedData = await put.json();
            if (Array.isArray(mergedData.items)) {
              serverItems = mergedData.items;
            }
          }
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
