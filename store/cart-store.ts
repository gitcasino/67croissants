"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { CartLine } from "@/types";
import { MAX_CART_QUANTITY, clampCartQuantity } from "@/lib/cart";

interface CartState {
  items: CartLine[];
  ownerId: string | null;
  ready: boolean;
  syncing: boolean;
  syncError: string | null;
  revision: number;
  addItem: (product: CartLine["product"], quantity?: number) => void;
  removeItem: (productId: string) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  clearCart: () => void;
  resetCart: () => void;
  setReady: (ready: boolean) => void;
  setServerItems: (items: CartLine[], ownerId: string) => void;
  itemCount: () => number;
  subtotal: () => number;
}

let syncTimer: ReturnType<typeof setTimeout> | null = null;
let syncInFlight = false;
let syncAgain = false;

function maxQuantityForStock(stock?: number) {
  if (typeof stock !== "number" || !Number.isFinite(stock)) {
    return MAX_CART_QUANTITY;
  }
  return Math.min(MAX_CART_QUANTITY, Math.max(0, Math.trunc(stock)));
}

function scheduleCartSync(delay = 120) {
  const state = useCartStore.getState();
  if (!state.ownerId || !state.ready) return;
  if (syncTimer) clearTimeout(syncTimer);
  syncTimer = setTimeout(() => {
    syncTimer = null;
    void flushCartSync();
  }, delay);
}

async function flushCartSync() {
  if (syncInFlight) {
    syncAgain = true;
    return;
  }

  const state = useCartStore.getState();
  if (!state.ownerId || !state.ready) return;

  const ownerId = state.ownerId;
  const revision = state.revision;
  const payload = {
    items: state.items.map((line) => ({
      productId: line.product.id,
      quantity: line.quantity,
    })),
  };

  syncInFlight = true;
  useCartStore.setState({ syncing: true });

  try {
    const res = await fetch("/api/cart", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error("Cart sync failed");

    const data = await res.json();
    const current = useCartStore.getState();
    if (
      current.ownerId === ownerId &&
      current.revision === revision &&
      Array.isArray(data.items)
    ) {
      useCartStore.setState({ items: data.items, syncError: null });
    }
  } catch {
    useCartStore.setState({ syncError: "Could not save your cart" });
  } finally {
    syncInFlight = false;
    useCartStore.setState({ syncing: false });

    const current = useCartStore.getState();
    if (
      syncAgain ||
      (current.ownerId === ownerId && current.revision !== revision)
    ) {
      syncAgain = false;
      scheduleCartSync(0);
    }
  }
}

export async function syncCartNow(): Promise<boolean> {
  if (syncTimer) {
    clearTimeout(syncTimer);
    syncTimer = null;
  }

  while (syncInFlight) {
    await new Promise((resolve) => setTimeout(resolve, 50));
  }

  const state = useCartStore.getState();
  if (!state.ownerId) return false;

  const ownerId = state.ownerId;
  const revision = state.revision;

  try {
    const res = await fetch("/api/cart", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: state.items.map((line) => ({
          productId: line.product.id,
          quantity: line.quantity,
        })),
      }),
    });
    if (!res.ok) return false;

    const data = await res.json();
    const current = useCartStore.getState();
    if (
      current.ownerId === ownerId &&
      current.revision === revision &&
      Array.isArray(data.items)
    ) {
      useCartStore.setState({
        items: data.items,
        syncError: null,
        syncing: false,
      });
    }
    return true;
  } catch {
    useCartStore.setState({ syncError: "Could not save your cart" });
    return false;
  }
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      ownerId: null,
      ready: false,
      syncing: false,
      syncError: null,
      revision: 0,

      addItem: (product, quantity = 1) => {
        const max = maxQuantityForStock(product.stock);
        const amount = clampCartQuantity(quantity, max);
        if (amount <= 0) return;
        set((state) => {
          const existing = state.items.find((i) => i.product.id === product.id);
          const items = existing
            ? state.items.map((i) =>
                i.product.id === product.id
                  ? {
                      ...i,
                      product,
                      quantity: Math.min(i.quantity + amount, max),
                    }
                  : i
              )
            : [...state.items, { product, quantity: amount }];
          return {
            items,
            revision: state.revision + 1,
            syncError: null,
          };
        });
        scheduleCartSync();
      },

      removeItem: (productId) => {
        set((state) => ({
          items: state.items.filter((i) => i.product.id !== productId),
          revision: state.revision + 1,
          syncError: null,
        }));
        scheduleCartSync();
      },

      updateQuantity: (productId, quantity) => {
        set((state) => ({
          items: state.items
            .map((i) =>
              i.product.id === productId
                ? {
                    ...i,
                    quantity: clampCartQuantity(
                      quantity,
                      maxQuantityForStock(i.product.stock)
                    ),
                  }
                : i
            )
            .filter((i) => i.quantity > 0),
          revision: state.revision + 1,
          syncError: null,
        }));
        scheduleCartSync();
      },

      clearCart: () => {
        set((state) => ({
          items: [],
          revision: state.revision + 1,
          syncError: null,
        }));
        scheduleCartSync();
      },

      resetCart: () =>
        set((state) => ({
          items: [],
          ownerId: null,
          ready: true,
          syncing: false,
          syncError: null,
          revision: state.revision + 1,
        })),

      setReady: (ready) => set({ ready }),

      setServerItems: (items, ownerId) =>
        set((state) => ({
          items,
          ownerId,
          ready: true,
          syncError: null,
          revision: state.revision + 1,
        })),

      itemCount: () => get().items.reduce((sum, i) => sum + i.quantity, 0),
      subtotal: () =>
        get().items.reduce((sum, i) => sum + i.product.price * i.quantity, 0),
    }),
    {
      name: "67croissants-cart",
      partialize: (state) => ({
        items: state.items,
        ownerId: state.ownerId,
      }),
    }
  )
);
