"use client";

import { create } from "zustand";
import { products as fallbackProducts } from "@/data/products";
import type { Product } from "@/types";

interface CatalogState {
  products: Product[];
  setProducts: (products: Product[]) => void;
}

export const useCatalogStore = create<CatalogState>()((set) => ({
  products: fallbackProducts,
  setProducts: (products) => set({ products }),
}));

export function setCatalogProducts(products: Product[]): void {
  useCatalogStore.getState().setProducts(products);
}

export function getCatalogProductsList(): Product[] {
  return useCatalogStore.getState().products;
}

export function getCatalogProductById(id: string): Product | undefined {
  return useCatalogStore.getState().products.find((product) => product.id === id);
}
