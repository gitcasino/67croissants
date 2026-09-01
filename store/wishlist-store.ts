"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { WishlistProduct } from "@/types";

interface WishlistState {
  items: WishlistProduct[];
  toggle: (product: WishlistProduct) => void;
  add: (product: WishlistProduct) => void;
  remove: (productId: string) => void;
  has: (productId: string) => boolean;
  clear: () => void;
}

export const useWishlistStore = create<WishlistState>()(
  persist(
    (set, get) => ({
      items: [],
      toggle: (product) => {
        const exists = get().items.some((i) => i.id === product.id);
        if (exists) {
          set((state) => ({ items: state.items.filter((i) => i.id !== product.id) }));
        } else {
          set((state) => ({ items: [...state.items, product] }));
        }
      },
      add: (product) => {
        if (!get().has(product.id)) {
          set((state) => ({ items: [...state.items, product] }));
        }
      },
      remove: (productId) =>
        set((state) => ({ items: state.items.filter((i) => i.id !== productId) })),
      has: (productId) => get().items.some((i) => i.id === productId),
      clear: () => set({ items: [] }),
    }),
    { name: "67croissants-wishlist" }
  )
);
