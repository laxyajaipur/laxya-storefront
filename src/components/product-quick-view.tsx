"use client";

import React, { useState, useEffect } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Dialog, DialogContent, DialogPortal, DialogOverlay } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useUIStore } from "@/stores/ui-store";
import { useCartStore } from "@/stores/cart-store";
import { useCurrencyStore } from "@/stores/currency-store";
import { useWishlistStore } from "@/stores/wishlist-store";
import { useCatalogProductById } from "@/components/catalog-provider";
import { formatPrice, FREE_SHIPPING_THRESHOLD_USD, getProductPrice } from "@/lib/currency";
import { Heart, ShoppingBag, Check, ChevronLeft, ChevronRight, ChevronDown, Maximize2, X, ZoomIn } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import Image from "next/image";

interface ProductQuickViewContentProps {
  productId: string;
  onClose: () => void;
}

const SIZE_CHART_IN = [
  { size: "S", bust: [34, 36], waist: [32, 34], hip: [36, 38], shoulder: 14 },
  { size: "M", bust: [36, 38], waist: [34, 36], hip: [38, 40], shoulder: 15 },
  { size: "L", bust: [38, 40], waist: [36, 38], hip: [40, 42], shoulder: 16 },
  { size: "XL", bust: [40, 42], waist: [38, 40], hip: [42, 44], shoulder: 16 },
  { size: "XXL", bust: [42, 44], waist: [40, 42], hip: [44, 46], shoulder: 16 },
  { size: "XXXL", bust: [44, 46], waist: [42, 44], hip: [46, 48], shoulder: 16 },
] as const;

function formatMeasure(value: readonly [number, number] | number, unit: "in" | "cm"): string {
  const convert = (n: number) => (unit === "cm" ? Math.round(n * 2.54) : n);
  if (typeof value === "number") {
    return `${convert(value)}`;
  }
  return `${convert(value[0])}–${convert(value[1])}`;
}

function sanitizeDescriptionHtml(html: string): string {
  return html
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "")
    .replace(/\son\w+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/javascript:/gi, "");
}

function ProductQuickViewContent({ productId, onClose }: ProductQuickViewContentProps) {
  const product = useCatalogProductById(productId);

  const addItem = useCartStore((state) => state.addItem);
  const cartItems = useCartStore((state) => state.items);
  const openCart = useCartStore((state) => state.openCart);
  const currency = useCurrencyStore((state) => state.currency);
  const toggleWishlist = useWishlistStore((state) => state.toggleItem);
  const wishlistItems = useWishlistStore((state) => state.items);

  const firstAvailableSize =
    product?.sizes.find((s) => product.sizeAvailability?.[s] !== false) || product?.sizes[0] || "";
  const [selectedSize, setSelectedSize] = useState<string>(firstAvailableSize);
  const [currentImageIndex, setCurrentImageIndex] = useState<number>(0);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [isSizeGuideOpen, setIsSizeGuideOpen] = useState<boolean>(false);
  const [isDescriptionExpanded, setIsDescriptionExpanded] = useState<boolean>(false);
  const [sizeUnit, setSizeUnit] = useState<"in" | "cm">("in");
  const [added, setAdded] = useState(false);
  const [mounted, setMounted] = useState<boolean>(false);
  const [liveSizeInventory, setLiveSizeInventory] = useState<Record<string, number>>({});

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!product?.shopifyVariantMap) return;
    const entries = Object.entries(product.shopifyVariantMap).filter(([, id]) =>
      Boolean(id),
    );
    if (entries.length === 0) return;

    let cancelled = false;
    fetch("/api/shopify/stock-check", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ variantIds: entries.map(([, id]) => id) }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { inventory?: Record<string, number> } | null) => {
        if (cancelled || !data?.inventory) return;
        const mapped: Record<string, number> = {};
        for (const [size, variantId] of entries) {
          if (typeof data.inventory[variantId] === "number") {
            mapped[size] = data.inventory[variantId];
          }
        }
        if (Object.keys(mapped).length > 0) {
          setLiveSizeInventory(mapped);
        }
      })
      .catch(() => {
        // Ignore transient network errors
      });

    return () => {
      cancelled = true;
    };
  }, [product?.id, product?.shopifyVariantMap]);

  if (!product) return null;

  const isFavorite = wishlistItems.includes(product.id);

  const handlePrevImage = () => {
    if (!product) return;
    setCurrentImageIndex((prev) => (prev === 0 ? product.images.length - 1 : prev - 1));
  };

  const handleNextImage = () => {
    if (!product) return;
    setCurrentImageIndex((prev) => (prev === product.images.length - 1 ? 0 : prev + 1));
  };

  // Keyboard navigation for Fullscreen Lightbox
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isFullscreen) return;
      if (e.key === "Escape") setIsFullscreen(false);
      if (e.key === "ArrowLeft") handlePrevImage();
      if (e.key === "ArrowRight") handleNextImage();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isFullscreen, product, currentImageIndex]);

  const selectedSizeStock =
    liveSizeInventory[selectedSize] ?? product.sizeInventory?.[selectedSize];
  const isSelectedSizeInStock =
    product.inStock &&
    (product.sizeAvailability?.[selectedSize] ?? true) &&
    (selectedSizeStock === undefined || selectedSizeStock > 0);
  const inCartForSize =
    cartItems.find((item) => item.productId === product.id && item.size === selectedSize)
      ?.quantity ?? 0;
  const canAddMore =
    selectedSizeStock === undefined || inCartForSize < selectedSizeStock;

  const handleAddToCart = () => {
    if (!selectedSize || !isSelectedSizeInStock || !canAddMore) return;
    addItem(product.id, selectedSize, selectedSizeStock);
    setAdded(true);
    setTimeout(() => {
      setAdded(false);
      onClose();
      openCart();
    }, 800);
  };

  const currentImage = product.images[currentImageIndex] || product.images[0];

  return (
    <>
      <DialogContent 
        className="max-w-4xl w-[95vw] md:w-full max-h-[90vh] overflow-y-auto p-0 bg-alabaster border-none md:rounded-none shadow-2xl"
        onPointerDownOutside={(e) => {
          if (isFullscreen || isSizeGuideOpen) e.preventDefault();
        }}
        onInteractOutside={(e) => {
          if (isFullscreen || isSizeGuideOpen) e.preventDefault();
        }}
      >
        <div className="grid md:grid-cols-12">
          {/* Product Media - 6 columns */}
          <div className="md:col-span-6 bg-white flex flex-col justify-between">
            <div
              onClick={() => setIsFullscreen(true)}
              className="relative aspect-[3/4] w-full overflow-hidden group cursor-zoom-in"
              title="Click to view full screen"
            >
              <Image
                key={currentImageIndex}
                src={currentImage}
                alt={`${product.name} image ${currentImageIndex + 1}`}
                fill
                className="object-cover transition-transform duration-500 group-hover:scale-103"
                sizes="(max-width: 768px) 100vw, 50vw"
                priority
              />

              {/* Top-Right Fullscreen Trigger Button */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsFullscreen(true);
                }}
                className="absolute right-3 top-3 z-20 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-obsidian shadow-md backdrop-blur-sm transition-all duration-300 hover:bg-white hover:scale-110 cursor-pointer border border-obsidian/5"
                title="Expand Full Screen"
                aria-label="Expand image full screen"
              >
                <Maximize2 className="h-4 w-4" />
              </button>

              {/* Hover Zoom Hint */}
              <div className="absolute inset-0 bg-black/10 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none z-10">
                <span className="flex items-center gap-1.5 bg-white/90 backdrop-blur-md px-3 py-1.5 rounded-full text-[10px] uppercase tracking-widest font-medium text-obsidian shadow-lg">
                  <ZoomIn className="h-3.5 w-3.5" /> Fullscreen View
                </span>
              </div>

              {/* Navigation Arrows on Both Ends */}
              {product.images.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handlePrevImage();
                    }}
                    className="absolute left-3 top-1/2 -translate-y-1/2 z-20 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-obsidian shadow-md backdrop-blur-sm transition-all duration-300 hover:bg-white hover:scale-110 cursor-pointer border border-obsidian/5"
                    aria-label="Previous image"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleNextImage();
                    }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 z-20 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-obsidian shadow-md backdrop-blur-sm transition-all duration-300 hover:bg-white hover:scale-110 cursor-pointer border border-obsidian/5"
                    aria-label="Next image"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>

                  {/* Counter Badge */}
                  <div className="absolute bottom-3 left-3 z-10 bg-obsidian/75 backdrop-blur-sm text-white px-2.5 py-0.5 text-[10px] tracking-widest font-mono rounded-full">
                    {currentImageIndex + 1} / {product.images.length}
                  </div>
                </>
              )}
            </div>

            {/* Thumbnail selector */}
            {product.images.length > 1 && (
              <div className="flex gap-2 p-3 overflow-x-auto justify-center bg-white border-t border-obsidian/5">
                {product.images.map((img, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setCurrentImageIndex(idx)}
                    className={`relative h-16 w-12 shrink-0 overflow-hidden border transition-all cursor-pointer ${
                      currentImageIndex === idx ? "border-gold ring-1 ring-gold" : "border-obsidian/10 opacity-60 hover:opacity-100"
                    }`}
                  >
                    <Image
                      src={img}
                      alt={`${product.name} alternate view ${idx + 1}`}
                      fill
                      className="object-cover"
                      sizes="48px"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

        {/* Product Info - 6 columns */}
        <div className="md:col-span-6 p-6 sm:p-8 flex flex-col justify-between">
          <div>
            {/* Product Badge */}
            {product.badge && (
              <div className="mb-3">
                <span className="inline-block text-[9px] font-medium uppercase tracking-[0.2em] text-gold border border-gold/25 px-2.5 py-0.5 rounded-full bg-gold/5">
                  {product.badge}
                </span>
              </div>
            )}

            {/* Title & Price */}
            <h2 className="font-serif text-2xl font-light tracking-wide text-obsidian sm:text-3xl">
              {product.name}
            </h2>
            
            <p className="mt-3 text-lg font-medium text-gold">
              {formatPrice(getProductPrice(product, selectedSize), currency)}
            </p>

            <div className="my-5 h-px bg-obsidian/5" />

            {/* Size Selector */}
            <div>
              <div className="flex justify-between items-center text-xs uppercase tracking-wider mb-2.5">
                <div className="flex items-center gap-2.5">
                  <span className="font-medium text-obsidian/85">Select Size</span>
                  {isSelectedSizeInStock &&
                    selectedSizeStock !== undefined &&
                    selectedSizeStock > 0 &&
                    selectedSizeStock <= 5 && (
                      <span className="text-[10px] font-semibold tracking-wider text-gold">
                        Only {selectedSizeStock} left
                      </span>
                    )}
                </div>
                <button
                  type="button"
                  onClick={() => setIsSizeGuideOpen(true)}
                  className="text-obsidian/55 underline underline-offset-4 cursor-pointer hover:text-gold transition-colors"
                >
                  Size Guide
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {product.sizes.map((size) => {
                  const liveQty = liveSizeInventory[size];
                  const sizeInStock =
                    (product.sizeAvailability?.[size] ?? product.inStock) &&
                    (liveQty === undefined || liveQty > 0);
                  return (
                    <button
                      key={size}
                      onClick={() => sizeInStock && setSelectedSize(size)}
                      disabled={!sizeInStock}
                      title={sizeInStock ? `Size ${size}` : `Size ${size} — Out of Stock`}
                      className={`min-w-11 h-11 px-3 border text-xs uppercase transition-all flex items-center justify-center font-medium ${
                        !sizeInStock
                          ? "border-obsidian/10 text-obsidian/30 line-through cursor-not-allowed bg-obsidian/5"
                          : selectedSize === size
                            ? "border-obsidian bg-obsidian text-white cursor-pointer"
                            : "border-obsidian/10 text-obsidian hover:border-obsidian cursor-pointer"
                      }`}
                    >
                      {size}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Description Accordion (Below Size) */}
            {(product.descriptionHtml || product.description) && (
              <div className="mt-6 pt-4 border-t border-obsidian/10">
                <button
                  type="button"
                  onClick={() => setIsDescriptionExpanded((prev) => !prev)}
                  aria-expanded={isDescriptionExpanded}
                  className="flex w-full items-center justify-between text-left py-1 cursor-pointer group"
                >
                  <span className="text-xs uppercase tracking-wider font-medium text-obsidian/85 group-hover:text-gold transition-colors">
                    Description
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 text-obsidian/60 transition-transform duration-200 group-hover:text-gold ${
                      isDescriptionExpanded ? "rotate-180" : ""
                    }`}
                  />
                </button>

                <div className="mt-2">
                  {product.descriptionHtml ? (
                    <div
                      className={`text-xs sm:text-[13px] leading-relaxed text-obsidian/75 space-y-1.5 [&_p]:leading-relaxed [&_strong]:font-semibold [&_strong]:text-obsidian [&_b]:font-semibold [&_b]:text-obsidian [&_ul]:list-disc [&_ul]:pl-4 [&_ul]:space-y-1 [&_ol]:list-decimal [&_ol]:pl-4 [&_ol]:space-y-1 ${
                        isDescriptionExpanded ? "" : "line-clamp-2"
                      }`}
                      dangerouslySetInnerHTML={{
                        __html: sanitizeDescriptionHtml(product.descriptionHtml),
                      }}
                    />
                  ) : (
                    <p
                      className={`text-xs sm:text-[13px] leading-relaxed text-obsidian/75 whitespace-pre-line ${
                        isDescriptionExpanded ? "" : "line-clamp-2"
                      }`}
                    >
                      {product.description}
                    </p>
                  )}

                  <button
                    type="button"
                    onClick={() => setIsDescriptionExpanded((prev) => !prev)}
                    className="mt-2 text-[11px] font-semibold uppercase tracking-[0.15em] text-gold hover:underline underline-offset-4 cursor-pointer"
                  >
                    {isDescriptionExpanded ? "Show less" : "Read more"}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* CTA Actions */}
          <div className="mt-8 flex flex-col gap-3">
            <div className="flex gap-2">
              <Button
                variant="dark"
                onClick={handleAddToCart}
                disabled={!isSelectedSizeInStock || !canAddMore || added}
                className="flex-1 h-12 uppercase tracking-[0.2em]"
              >
                {added ? (
                  <span className="flex items-center justify-center gap-2">
                    <Check className="h-4 w-4" /> Added to Cart
                  </span>
                ) : !isSelectedSizeInStock ? (
                  "Out of Stock"
                ) : !canAddMore ? (
                  `Max Stock in Cart (${selectedSizeStock})`
                ) : (
                  <span className="flex items-center justify-center gap-2">
                    <ShoppingBag className="h-4 w-4" /> Add to Cart
                  </span>
                )}
              </Button>
              
              <Button
                variant="outline"
                size="icon"
                onClick={() => toggleWishlist(product.id)}
                className={`h-12 w-12 border ${
                  isFavorite
                    ? "border-gold text-gold bg-gold/5"
                    : "border-obsidian/10 text-obsidian hover:border-gold hover:text-gold"
                }`}
                aria-label={isFavorite ? "Remove from wishlist" : "Add to wishlist"}
              >
                <Heart className={`h-4.5 w-4.5 ${isFavorite ? "fill-current" : ""}`} />
              </Button>
            </div>

            {/* Guarantees */}
            <p className="text-[10px] text-center text-obsidian/45 tracking-wider mt-4">
              {FREE_SHIPPING_THRESHOLD_USD <= 0
                ? "Free shipping on prepaid orders. 30-day returns."
                : `Complimentary shipping on orders ${formatPrice(FREE_SHIPPING_THRESHOLD_USD, currency)}+. 30-day returns.`}
            </p>
          </div>
        </div>
      </div>
    </DialogContent>

    {/* Fullscreen Image Lightbox Overlay */}
    <Dialog open={isFullscreen} onOpenChange={setIsFullscreen}>
      <DialogPortal>
        <DialogOverlay className="fixed inset-0 bg-black/95 backdrop-blur-xl z-[9998]" />
        <DialogPrimitive.Content className="fixed inset-0 z-[9999] flex flex-col items-center justify-between p-4 sm:p-6 outline-none border-none bg-transparent select-none translate-x-0 translate-y-0 max-w-none w-full h-full pointer-events-auto">
          <DialogPrimitive.Title className="sr-only">
            {product.name} Fullscreen Image View
          </DialogPrimitive.Title>
          <DialogPrimitive.Description className="sr-only">
            Fullscreen image viewer with thumbnail navigation
          </DialogPrimitive.Description>

          {/* Top Control Bar */}
          <div className="w-full max-w-7xl flex items-center justify-between text-white pt-2 px-2 z-30">
            <div className="flex flex-col">
              <span className="text-xs uppercase tracking-[0.25em] text-gold font-semibold">
                {product.name}
              </span>
              <span className="text-[10px] tracking-widest opacity-60 font-mono mt-0.5">
                Image {currentImageIndex + 1} of {product.images.length}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setIsFullscreen(false)}
              className="flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white hover:text-obsidian transition-all cursor-pointer shadow-xl border border-white/20 z-40 pointer-events-auto"
              aria-label="Close fullscreen view"
              title="Close (ESC)"
            >
              <X className="h-6 w-6" />
            </button>
          </div>

          {/* Center High-Definition Zoom Image */}
          <div className="relative flex-1 w-full max-w-7xl my-4 flex items-center justify-center overflow-hidden">
            <AnimatePresence mode="wait">
              <motion.div
                key={currentImageIndex}
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.97 }}
                transition={{ duration: 0.2 }}
                className="relative h-full w-full flex items-center justify-center"
              >
                <Image
                  src={currentImage}
                  alt={`${product.name} full image view ${currentImageIndex + 1}`}
                  fill
                  priority
                  className="object-contain max-h-[85vh] max-w-[92vw]"
                  sizes="100vw"
                />
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Fixed Top-Layer Navigation Arrows */}
          {product.images.length > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handlePrevImage();
                }}
                className="fixed left-4 sm:left-8 top-1/2 -translate-y-1/2 z-[10000] flex h-14 w-14 items-center justify-center rounded-full bg-black/80 text-white border border-white/30 shadow-2xl backdrop-blur-md transition-all hover:bg-gold hover:border-gold hover:scale-110 cursor-pointer pointer-events-auto"
                aria-label="Previous image"
              >
                <ChevronLeft className="h-8 w-8" />
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleNextImage();
                }}
                className="fixed right-4 sm:right-8 top-1/2 -translate-y-1/2 z-[10000] flex h-14 w-14 items-center justify-center rounded-full bg-black/80 text-white border border-white/30 shadow-2xl backdrop-blur-md transition-all hover:bg-gold hover:border-gold hover:scale-110 cursor-pointer pointer-events-auto"
                aria-label="Next image"
              >
                <ChevronRight className="h-8 w-8" />
              </button>
            </>
          )}

          {/* Bottom Thumbnail Strip */}
          {product.images.length > 1 && (
            <div className="flex gap-2.5 overflow-x-auto p-2 max-w-xl justify-center z-30 pointer-events-auto">
              {product.images.map((img, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setCurrentImageIndex(idx);
                  }}
                  className={`relative h-16 w-12 shrink-0 overflow-hidden border-2 transition-all cursor-pointer pointer-events-auto ${
                    currentImageIndex === idx ? "border-gold scale-105" : "border-white/20 opacity-50 hover:opacity-100"
                  }`}
                >
                  <Image
                    src={img}
                    alt={`Thumbnail ${idx + 1}`}
                    fill
                    className="object-cover"
                    sizes="48px"
                  />
                </button>
              ))}
            </div>
          )}
        </DialogPrimitive.Content>
      </DialogPortal>
    </Dialog>

    {/* Size Guide Modal */}
    <Dialog open={isSizeGuideOpen} onOpenChange={setIsSizeGuideOpen}>
      <DialogPortal>
        <DialogOverlay className="fixed inset-0 bg-black/75 backdrop-blur-sm z-[9998]" />
        <DialogPrimitive.Content className="fixed left-1/2 top-1/2 z-[9999] w-[94vw] max-w-2xl -translate-x-1/2 -translate-y-1/2 bg-alabaster p-6 sm:p-8 shadow-2xl outline-none border border-obsidian/10">
          {/* Header */}
          <div className="flex items-start justify-between gap-4 border-b border-obsidian/10 pb-4">
            <div>
              <span className="text-[9px] font-semibold uppercase tracking-[0.25em] text-gold">
                Garment Measurements
              </span>
              <DialogPrimitive.Title className="mt-1 font-serif text-2xl font-light tracking-wide text-obsidian">
                Size Guide
              </DialogPrimitive.Title>
              <DialogPrimitive.Description className="sr-only">
                Laxya garment size chart measurements in inches and centimeters
              </DialogPrimitive.Description>
            </div>

            <div className="flex items-center gap-3">
              {/* Unit Toggle: IN / CM */}
              <div
                className="inline-flex border border-obsidian/15 bg-white p-0.5"
                role="group"
                aria-label="Measurement unit"
              >
                <button
                  type="button"
                  onClick={() => setSizeUnit("in")}
                  className={`px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] transition-colors cursor-pointer ${
                    sizeUnit === "in"
                      ? "bg-obsidian text-white"
                      : "text-obsidian/65 hover:text-obsidian"
                  }`}
                >
                  IN
                </button>
                <button
                  type="button"
                  onClick={() => setSizeUnit("cm")}
                  className={`px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] transition-colors cursor-pointer ${
                    sizeUnit === "cm"
                      ? "bg-obsidian text-white"
                      : "text-obsidian/65 hover:text-obsidian"
                  }`}
                >
                  CM
                </button>
              </div>

              <button
                type="button"
                onClick={() => setIsSizeGuideOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full text-obsidian/70 hover:bg-obsidian/5 hover:text-obsidian transition-colors cursor-pointer"
                aria-label="Close size guide"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Measurement Table */}
          <div className="mt-5 overflow-x-auto border border-obsidian/10 bg-white">
            <table className="w-full text-center border-collapse">
              <thead>
                <tr className="border-b border-obsidian/10 bg-alabaster/70 text-[10px] font-semibold uppercase tracking-[0.18em] text-obsidian/80">
                  <th className="py-3.5 px-3 text-left pl-4">Size</th>
                  <th className="py-3.5 px-3">Bust ({sizeUnit})</th>
                  <th className="py-3.5 px-3">Waist ({sizeUnit})</th>
                  <th className="py-3.5 px-3">Hip ({sizeUnit})</th>
                  <th className="py-3.5 px-3 pr-4">Shoulder ({sizeUnit})</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-obsidian/5 text-xs sm:text-sm text-obsidian/80">
                {SIZE_CHART_IN.map((row) => {
                  const isCurrent = selectedSize.toUpperCase() === row.size;
                  return (
                    <tr
                      key={row.size}
                      className={`transition-colors ${
                        isCurrent
                          ? "bg-gold/8 font-medium text-obsidian"
                          : "hover:bg-alabaster/50"
                      }`}
                    >
                      <td className="py-3 px-3 pl-4 text-left font-semibold tracking-wider text-obsidian">
                        <span className="inline-flex items-center gap-2">
                          {row.size}
                          {isCurrent && (
                            <span className="text-[9px] uppercase tracking-[0.15em] text-gold font-semibold">
                              Selected
                            </span>
                          )}
                        </span>
                      </td>
                      <td className="py-3 px-3 tabular-nums">{formatMeasure(row.bust, sizeUnit)}</td>
                      <td className="py-3 px-3 tabular-nums">{formatMeasure(row.waist, sizeUnit)}</td>
                      <td className="py-3 px-3 tabular-nums">{formatMeasure(row.hip, sizeUnit)}</td>
                      <td className="py-3 px-3 pr-4 tabular-nums">{formatMeasure(row.shoulder, sizeUnit)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Fit Note */}
          <p className="mt-4 text-[11px] leading-relaxed text-obsidian/60">
            Measurements shown are body/garment fit guides in{" "}
            <span className="font-medium text-obsidian">
              {sizeUnit === "in" ? "inches (in)" : "centimeters (cm)"}
            </span>
            . If you are between sizes or prefer a relaxed fit, we recommend sizing up.
          </p>
        </DialogPrimitive.Content>
      </DialogPortal>
    </Dialog>
  </>
);
}

export function ProductQuickView() {
  const quickViewProductId = useUIStore((state) => state.quickViewProductId);
  const closeQuickView = useUIStore((state) => state.closeQuickView);

  return (
    <Dialog open={!!quickViewProductId} onOpenChange={(open) => !open && closeQuickView()}>
      {quickViewProductId && (
        <ProductQuickViewContent
          key={quickViewProductId}
          productId={quickViewProductId}
          onClose={closeQuickView}
        />
      )}
    </Dialog>
  );
}
