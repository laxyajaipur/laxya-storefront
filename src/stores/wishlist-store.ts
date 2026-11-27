"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

interface WishlistState {
  items: string[];
  toggleItem: (productId: string) => void;
  hasItem: (productId: string) => boolean;
}

export const useWishlistStore = create<WishlistState>()(
  persist(
    (set, get) => ({
      items: [],

      toggleItem: (productId) => {
        const items = Array.from(new Set(get().items));
        if (items.includes(productId)) {
          set({ items: items.filter((id) => id !== productId) });
          return;
        }
        set({ items: [...items, productId] });
      },

      hasItem: (productId) => get().items.includes(productId),
    }),
    {
      name: "laxya-wishlist",
      onRehydrateStorage: () => (state) => {
        if (state) {
          const cleaned = Array.from(new Set(state.items));
          if (cleaned.length !== state.items.length) {
            state.items = cleaned;
          }
        }
      },
    },
  ),
);
