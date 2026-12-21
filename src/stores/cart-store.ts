"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { CartItem } from "@/types";

interface CartState {
  items: CartItem[];
  promoCode: string | null;
  discountPercent: number;
  shopifyCartId: string | null;
  isOpen: boolean;
  isCheckoutOpen: boolean;
  addItem: (productId: string, size: string, maxQuantity?: number) => void;
  removeItem: (productId: string, size: string) => void;
  updateQuantity: (
    productId: string,
    size: string,
    quantity: number,
    maxQuantity?: number,
  ) => void;
  applyPromo: (code: string, discountPercent: number) => void;
  clearPromo: () => void;
  setShopifyCartId: (cartId: string | null) => void;
  clearCart: () => void;
  openCart: () => void;
  closeCart: () => void;
  openCheckout: () => void;
  closeCheckout: () => void;
}

function itemKey(productId: string, size: string) {
  return `${productId}::${size}`;
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      promoCode: null,
      discountPercent: 0,
      shopifyCartId: null,
      isOpen: false,
      isCheckoutOpen: false,

      addItem: (productId, size, maxQuantity) => {
        if (typeof maxQuantity === "number" && maxQuantity <= 0) {
          return;
        }

        const items = get().items;
        const existing = items.find(
          (item) => item.productId === productId && item.size === size,
        );

        if (existing) {
          const targetQty = existing.quantity + 1;
          const clampedQty =
            typeof maxQuantity === "number"
              ? Math.min(targetQty, maxQuantity)
              : targetQty;

          set({
            items: items.map((item) =>
              item.productId === productId && item.size === size
                ? { ...item, quantity: clampedQty }
                : item,
            ),
            shopifyCartId: null,
            isOpen: true,
          });
          return;
        }

        set({
          items: [...items, { productId, size, quantity: 1 }],
          shopifyCartId: null,
          isOpen: true,
        });
      },

      removeItem: (productId, size) => {
        set({
          items: get().items.filter(
            (item) => !(item.productId === productId && item.size === size),
          ),
          shopifyCartId: null,
        });
      },

      updateQuantity: (productId, size, quantity, maxQuantity) => {
        const clampedQty =
          typeof maxQuantity === "number"
            ? Math.min(quantity, maxQuantity)
            : quantity;

        if (clampedQty <= 0) {
          get().removeItem(productId, size);
          return;
        }

        set({
          items: get().items.map((item) =>
            item.productId === productId && item.size === size
              ? { ...item, quantity: clampedQty }
              : item,
          ),
          shopifyCartId: null,
        });
      },

      applyPromo: (code, discountPercent) => {
        set({ promoCode: code, discountPercent });
      },

      clearPromo: () => set({ promoCode: null, discountPercent: 0 }),

      setShopifyCartId: (cartId) => set({ shopifyCartId: cartId }),

      clearCart: () =>
        set({ items: [], promoCode: null, discountPercent: 0, shopifyCartId: null }),

      openCart: () => set({ isOpen: true }),
      closeCart: () => set({ isOpen: false }),
      openCheckout: () => set({ isCheckoutOpen: true, isOpen: false }),
      closeCheckout: () => set({ isCheckoutOpen: false }),
    }),
    {
      name: "laxya-cart",
      partialize: (state) => ({
        items: state.items,
        promoCode: state.promoCode,
        discountPercent: state.discountPercent,
        shopifyCartId: state.shopifyCartId,
      }),
    },
  ),
);

export function getCartItemCount(items: CartItem[]) {
  return items.reduce((total, item) => total + item.quantity, 0);
}

export { itemKey as cartItemKey };
