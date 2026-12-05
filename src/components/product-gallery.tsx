"use client";

import React, { useState, useEffect, useRef } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useCatalogCategories, useCatalogProducts } from "@/components/catalog-provider";
import { useCurrencyStore } from "@/stores/currency-store";
import { useWishlistStore } from "@/stores/wishlist-store";
import { useUIStore } from "@/stores/ui-store";
import { formatPrice } from "@/lib/currency";
import { Heart, Eye, Loader2, ArrowRight, ChevronDown } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import Image from "next/image";
import type { ProductCategory, Product } from "@/types";

export function ProductGallery() {
  const products = useCatalogProducts();
  const dynamicCategories = useCatalogCategories();
  const selectedGalleryTab = useUIStore((state) => state.selectedGalleryTab);
  const setSelectedGalleryTab = useUIStore((state) => state.setSelectedGalleryTab);
  const openQuickView = useUIStore((state) => state.openQuickView);

  const [activeTab, setActiveTab] = useState<string>(selectedGalleryTab || "all");
  const [isTabLoading, setIsTabLoading] = useState<boolean>(false);
  const [hoveredProductId, setHoveredProductId] = useState<string | null>(null);
  const [moreOpen, setMoreOpen] = useState<boolean>(false);
  const [visibleTabCount, setVisibleTabCount] = useState<number>(7);
  const moreDropdownRef = useRef<HTMLDivElement>(null);
  const currency = useCurrencyStore((state) => state.currency);
  const toggleWishlist = useWishlistStore((state) => state.toggleItem);
  const wishlistItems = useWishlistStore((state) => state.items);

  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);

    const updateVisibleCount = () => {
      const width = window.innerWidth;
      if (width < 640) {
        setVisibleTabCount(2);
      } else if (width < 1024) {
        setVisibleTabCount(4);
      } else if (width < 1280) {
        setVisibleTabCount(6);
      } else {
        setVisibleTabCount(7);
      }
    };

    updateVisibleCount();
    window.addEventListener("resize", updateVisibleCount);
    return () => window.removeEventListener("resize", updateVisibleCount);
  }, []);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (moreDropdownRef.current && !moreDropdownRef.current.contains(event.target as Node)) {
        setMoreOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMoreOpen(false);
    };
    document.addEventListener("mousedown", handleOutsideClick);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const handleTabChange = (val: string) => {
    setMoreOpen(false);
    if (val === activeTab) return;
    setIsTabLoading(true);
    setActiveTab(val);
    setSelectedGalleryTab(val);
    setTimeout(() => {
      setIsTabLoading(false);
    }, 300);
  };

  useEffect(() => {
    if (selectedGalleryTab && selectedGalleryTab !== activeTab) {
      handleTabChange(selectedGalleryTab);
    }
  }, [selectedGalleryTab]);

  // Filter products based on selected tab
  const getFilteredProducts = (category: string): Product[] => {
    if (category === "wishlist") {
      return products.filter((product) => wishlistItems.includes(product.id));
    }
    if (category === "all") return products;
    return products.filter((product) => product.category.includes(category as ProductCategory));
  };

  const validWishlistCount = wishlistItems.filter((id) => products.some((p) => p.id === id)).length;

  const categories: { value: string; label: string }[] = [
    { value: "all", label: "All Products" },
    ...dynamicCategories,
    { value: "wishlist", label: `Wishlist (${mounted ? validWishlistCount : 0})` },
  ];

  const primaryCategories = categories.slice(0, visibleTabCount);
  const overflowCategories = categories.slice(visibleTabCount);
  const activeOverflowCategory = overflowCategories.find((c) => c.value === activeTab);

  const filteredProducts = getFilteredProducts(activeTab);

  const activeHeading =
    activeTab === "all"
      ? "THE COLLECTION"
      : activeTab === "wishlist"
        ? "YOUR WISHLIST"
        : (categories.find((c) => c.value === activeTab)?.label || "THE COLLECTION").toUpperCase();

  return (
    <section id="gallery" className="py-20 bg-alabaster md:py-28">
      <div className="mx-auto max-w-7xl px-6 md:px-12">
        
        {/* Header Title with Dynamic Collection Heading & View All */}
        <div className="flex flex-col md:flex-row items-center justify-between border-b border-obsidian/10 pb-6 gap-4">
          <div className="text-center md:text-left">
            <h2 className="font-serif text-3xl font-light tracking-wide text-obsidian sm:text-4xl">
              {activeHeading}
            </h2>
          </div>

          <button
            onClick={() => handleTabChange("all")}
            className="group inline-flex items-center gap-2 text-xs uppercase tracking-[0.2em] font-medium text-obsidian hover:text-gold transition-colors cursor-pointer"
          >
            <span>View All</span>
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </button>
        </div>

        {/* Radix Tabs Component */}
        <Tabs
          defaultValue="all"
          value={activeTab}
          onValueChange={handleTabChange}
          className="mt-8 flex flex-col items-center"
        >
          <div className="mb-6 flex items-center justify-center border-b border-obsidian/5 w-full">
            <TabsList className="flex flex-nowrap items-center justify-center gap-1 border-b-0 bg-transparent p-0">
              {primaryCategories.map((cat) => (
                <TabsTrigger
                  key={cat.value}
                  value={cat.value}
                  className="cursor-pointer whitespace-nowrap px-3 pb-3 text-[11px] uppercase tracking-[0.12em]"
                >
                  {cat.label}
                </TabsTrigger>
              ))}
            </TabsList>

            {overflowCategories.length > 0 && (
              <div className="relative ml-1" ref={moreDropdownRef}>
                <button
                  type="button"
                  onClick={() => setMoreOpen((prev) => !prev)}
                  aria-expanded={moreOpen}
                  className={`relative flex items-center gap-1 whitespace-nowrap px-3 pb-3 text-[11px] uppercase tracking-[0.12em] transition-colors cursor-pointer ${
                    activeOverflowCategory
                      ? "text-obsidian font-medium"
                      : "text-obsidian/50 hover:text-obsidian"
                  }`}
                >
                  <span>{activeOverflowCategory ? activeOverflowCategory.label : "More"}</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform duration-200 ${
                      moreOpen ? "rotate-180 text-gold" : ""
                    }`}
                  />
                  {activeOverflowCategory && (
                    <span className="absolute bottom-0 left-0 h-px w-full bg-gold" />
                  )}
                </button>

                {moreOpen && (
                  <div className="absolute right-0 top-full mt-2 w-52 bg-white/95 backdrop-blur-md border border-obsidian/10 shadow-xl py-2 z-40">
                    {overflowCategories.map((cat) => {
                      const isSelected = activeTab === cat.value;
                      return (
                        <button
                          key={cat.value}
                          type="button"
                          onClick={() => handleTabChange(cat.value)}
                          className={`w-full text-left px-4 py-2 text-[11px] uppercase tracking-[0.12em] transition-colors cursor-pointer ${
                            isSelected
                              ? "bg-gold/10 text-gold font-semibold"
                              : "text-obsidian/80 hover:bg-gold/10 hover:text-gold"
                          }`}
                        >
                          {cat.label}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Grid Layouts inside TabsContent */}
          <div className="relative w-full min-h-[520px]">
            {/* Elegant Luxury Tab Spinner Overlay */}
            <AnimatePresence>
              {isTabLoading && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.15 }}
                  className="absolute inset-0 z-30 flex items-start justify-center pt-24 bg-alabaster/40 backdrop-blur-[2px]"
                >
                  <div className="flex items-center gap-3 bg-white/95 px-6 py-3 rounded-full border border-gold/25 shadow-xl backdrop-blur-md">
                    <Loader2 className="h-4 w-4 animate-spin text-gold" />
                    <span className="text-[10px] font-semibold uppercase tracking-[0.22em] text-obsidian">
                      Updating Outfits...
                    </span>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <motion.div
              key={activeTab}
              initial={{ opacity: 0.8 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.2 }}
              className="w-full"
            >
              <TabsContent value={activeTab} className="mt-6">
                {activeTab === "wishlist" && filteredProducts.length === 0 ? (
                  <div className="my-8 flex flex-col items-center justify-center text-center p-10 bg-white border border-obsidian/5 max-w-md mx-auto rounded-sm shadow-sm">
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gold/10 text-gold mb-3">
                      <Heart className="h-5 w-5" strokeWidth={1.5} />
                    </div>
                    <h4 className="font-serif text-xl font-light tracking-wide text-obsidian">Your Wishlist is Empty</h4>
                    <p className="mt-2 text-xs leading-relaxed text-obsidian/60 max-w-xs">
                      Explore our handcrafted collection and tap the heart icon on your favorite outfits to save them here.
                    </p>
                    <button
                      onClick={() => {
                        setActiveTab("all");
                        setSelectedGalleryTab("all");
                      }}
                      className="mt-5 px-6 py-2.5 bg-obsidian text-white text-[10px] uppercase tracking-[0.2em] transition-all hover:bg-gold cursor-pointer"
                    >
                      Explore Collection
                    </button>
                  </div>
                ) : (
                  <div className="grid gap-x-6 gap-y-10 grid-cols-2 lg:grid-cols-4 md:gap-y-12">
                    {filteredProducts.map((product) => {
                      const isFavorite = mounted ? wishlistItems.includes(product.id) : false;
                      
                      return (
                        <div
                          key={product.id}
                          className="group relative flex flex-col justify-between"
                        >
                          {/* Interactive Image Container */}
                          <div
                            className="relative aspect-[3/4] w-full overflow-hidden bg-white border border-transparent transition-all duration-500 hover:border-gold/30 hover:shadow-lg cursor-pointer"
                            onClick={() => openQuickView(product.id)}
                            onMouseEnter={() => setHoveredProductId(product.id)}
                            onMouseLeave={() => setHoveredProductId(null)}
                          >
                            {/* Image Hover Swap */}
                            <div className="absolute inset-0">
                              {/* Base Image */}
                              <Image
                                src={product.images[0]}
                                alt={product.name}
                                fill
                                className={`object-cover transition-transform duration-700 group-hover:scale-105 ${
                                  product.images[1] ? "group-hover:opacity-0" : ""
                                }`}
                                sizes="(max-width: 768px) 50vw, 25vw"
                              />
                              {/* Hover Alternate Image (mounted on demand to halve initial image loads) */}
                              {product.images[1] && hoveredProductId === product.id && (
                                <Image
                                  src={product.images[1]}
                                  alt={`${product.name} detail view`}
                                  fill
                                  className="object-cover absolute inset-0 opacity-0 transition-all duration-700 scale-102 group-hover:scale-105 group-hover:opacity-100"
                                  sizes="(max-width: 768px) 50vw, 25vw"
                                />
                              )}
                            </div>

                            {/* Top Actions: Badges & Wishlist */}
                            <div className="absolute left-3 top-3 right-3 z-10 flex items-center justify-between pointer-events-none">
                              <div className="flex items-center gap-1.5">
                                {!product.inStock ? (
                                  <span className="inline-block bg-obsidian/90 backdrop-blur-sm px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.15em] text-white">
                                    Sold Out
                                  </span>
                                ) : (
                                  product.badge && (
                                    <span className="inline-block bg-white/90 backdrop-blur-sm px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.15em] text-gold border border-gold/10">
                                      {product.badge}
                                    </span>
                                  )
                                )}
                              </div>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleWishlist(product.id);
                                }}
                                className="pointer-events-auto flex h-8 w-8 items-center justify-center rounded-full bg-white/95 text-obsidian shadow-sm transition-all hover:scale-105"
                                aria-label={isFavorite ? "Remove from wishlist" : "Add to wishlist"}
                              >
                                <Heart
                                  className={`h-4 w-4 transition-colors ${
                                    isFavorite ? "fill-gold text-gold" : "text-obsidian hover:text-gold"
                                  }`}
                                />
                              </button>
                            </div>

                            {/* Bottom Quick View Overlay Button */}
                            <div className="absolute inset-0 flex items-center justify-center bg-obsidian/10 opacity-0 backdrop-blur-[1px] transition-all duration-300 group-hover:opacity-100">
                              <motion.button
                                whileHover={{ scale: 1.05 }}
                                whileTap={{ scale: 0.95 }}
                                className="flex items-center gap-2 bg-white/95 px-5 py-2.5 text-[10px] font-medium uppercase tracking-[0.2em] text-obsidian shadow-lg hover:bg-obsidian hover:text-white transition-colors"
                              >
                                <Eye className="h-3 w-3" /> Quick View
                              </motion.button>
                            </div>
                          </div>

                          {/* Product Info Description */}
                          <div className="mt-4 flex flex-col items-center text-center">
                            <h3
                              className="font-serif text-sm font-light tracking-wide text-obsidian hover:text-gold transition-colors cursor-pointer"
                              onClick={() => openQuickView(product.id)}
                            >
                              {product.name}
                            </h3>
                            <p className="mt-1.5 text-xs font-medium tracking-wide text-gold">
                              {mounted ? formatPrice(product.priceUSD, currency) : formatPrice(product.priceUSD, "USD")}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </TabsContent>
            </motion.div>
          </div>
        </Tabs>
      </div>
    </section>
  );
}
