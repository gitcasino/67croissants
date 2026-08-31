"use client";

import { create } from "zustand";

interface UICartOpen {
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
}

interface UIMobileNav {
  mobileNavOpen: boolean;
  setMobileNavOpen: (open: boolean) => void;
}

export const useCartDrawer = create<UICartOpen>((set) => ({
  cartOpen: false,
  setCartOpen: (open) => set({ cartOpen: open }),
}));

export const useMobileNav = create<UIMobileNav>((set) => ({
  mobileNavOpen: false,
  setMobileNavOpen: (open) => set({ mobileNavOpen: open }),
}));
