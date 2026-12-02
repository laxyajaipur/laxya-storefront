"use client";

import React, { createContext, useContext, useEffect } from "react";
import { setCatalogProducts } from "@/stores/catalog-store";
import { useCartStore } from "@/stores/cart-store";
import { isShopifyCartCompleted } from "@/lib/shopify";
import type { Product, StorefrontMedia } from "@/types";

interface CatalogContextValue {
  products: Product[];
  media: StorefrontMedia;
}

const CatalogContext = createContext<CatalogContextValue | null>(null);

export function CatalogProvider({
  initialProducts,
  initialMedia,
  children,
}: {
  initialProducts: Product[];
  initialMedia: StorefrontMedia;
  children: React.ReactNode;
}) {
  const shopifyCartId = useCartStore((state) => state.shopifyCartId);
  const cartItemCount = useCartStore((state) => state.items.length);
  const clearCart = useCartStore((state) => state.clearCart);

  useEffect(() => {
    setCatalogProducts(initialProducts);
  }, [initialProducts]);

  useEffect(() => {
    if (!shopifyCartId || cartItemCount === 0) return;

    let cancelled = false;
    const syncCompletedCheckout = async () => {
      const completed = await isShopifyCartCompleted(shopifyCartId);
      if (!cancelled && completed) {
        clearCart();
      }
    };

    syncCompletedCheckout();

    const handlePageShow = () => {
      if (document.visibilityState === "visible") {
        syncCompletedCheckout();
      }
    };

    window.addEventListener("pageshow", handlePageShow);
    document.addEventListener("visibilitychange", handlePageShow);
    return () => {
      cancelled = true;
      window.removeEventListener("pageshow", handlePageShow);
      document.removeEventListener("visibilitychange", handlePageShow);
    };
  }, [shopifyCartId, cartItemCount, clearCart]);

  return (
    <CatalogContext.Provider value={{ products: initialProducts, media: initialMedia }}>
      {children}
    </CatalogContext.Provider>
  );
}

export function useCatalogProducts(): Product[] {
  const ctx = useContext(CatalogContext);
  if (!ctx) {
    throw new Error("useCatalogProducts must be used within CatalogProvider");
  }
  return ctx.products;
}

export function useCatalogProductById(id: string | null | undefined): Product | undefined {
  const products = useCatalogProducts();
  if (!id) return undefined;
  return products.find((product) => product.id === id);
}

export function useStorefrontMedia(): StorefrontMedia {
  const ctx = useContext(CatalogContext);
  if (!ctx) {
    throw new Error("useStorefrontMedia must be used within CatalogProvider");
  }
  return ctx.media;
}
