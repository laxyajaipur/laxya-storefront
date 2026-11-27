"use client";

import React, { createContext, useContext, useEffect } from "react";
import { setCatalogProducts } from "@/stores/catalog-store";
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
  useEffect(() => {
    setCatalogProducts(initialProducts);
  }, [initialProducts]);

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
