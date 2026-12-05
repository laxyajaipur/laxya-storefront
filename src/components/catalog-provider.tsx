"use client";

import React, { createContext, useContext, useEffect, useMemo } from "react";
import { setCatalogProducts } from "@/stores/catalog-store";
import { useCartStore } from "@/stores/cart-store";
import { isShopifyCartCompleted } from "@/lib/shopify";
import type { CategoryTab, Product, StorefrontMedia } from "@/types";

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

const DEFAULT_CATEGORIES: CategoryTab[] = [
  { value: "new-arrivals", label: "New Arrivals" },
  { value: "cotton-kurta-sets", label: "Cotton Kurta Sets" },
  { value: "co-ord-sets", label: "Co-ord Sets" },
  { value: "anarkalis", label: "Anarkalis" },
  { value: "festive-sets", label: "Festive Sets" },
  { value: "short-kurtis", label: "Short Kurtis" },
  { value: "sharara-sets", label: "Sharara Sets" },
];

const RESERVED_CATEGORY_VALUES = new Set(["all", "wishlist", "frontpage", "home-page"]);

/**
 * Returns the merged category tabs: base categories (matching active products or collections)
 * plus any newly created Shopify Collections automatically.
 */
export function useCatalogCategories(): CategoryTab[] {
  const products = useCatalogProducts();
  const { collections } = useStorefrontMedia();

  return useMemo(() => {
    const collectionBySlug = new Map(
      (collections || []).map((c) => [c.value.toLowerCase(), c]),
    );
    const result: CategoryTab[] = [];
    const seen = new Set<string>();

    for (const base of DEFAULT_CATEGORIES) {
      const hasProduct = products.some((p) => p.category.includes(base.value));
      const shopifyCol = collectionBySlug.get(base.value);
      if (hasProduct || shopifyCol) {
        result.push({
          value: base.value,
          label: shopifyCol?.label || base.label,
        });
        seen.add(base.value);
      }
    }

    for (const col of collections || []) {
      const key = col.value.toLowerCase();
      if (seen.has(key) || RESERVED_CATEGORY_VALUES.has(key)) continue;
      result.push(col);
      seen.add(key);
    }

    return result;
  }, [products, collections]);
}
