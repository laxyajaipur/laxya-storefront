"use client";

import React, { useState, useEffect, useCallback } from "react";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { useCartStore } from "@/stores/cart-store";
import { useCurrencyStore } from "@/stores/currency-store";
import { useCartTotals } from "@/hooks/use-cart-totals";
import { useCatalogProducts } from "@/components/catalog-provider";
import {
  formatPrice,
  getProductPrice,
  CURRENCY_SYMBOLS,
  TIER1_DISCOUNT_AMOUNT_INR,
  TIER2_DISCOUNT_AMOUNT_INR,
} from "@/lib/currency";
import { buildShopifyCheckoutUrl, createShopifyCheckoutSession } from "@/lib/shopify";
import type { Product } from "@/types";
import {
  Minus,
  Plus,
  Trash2,
  Tag,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from "lucide-react";
import Image from "next/image";

export function CartDrawer() {
  const products = useCatalogProducts();
  const isOpen = useCartStore((state) => state.isOpen);
  const closeCart = useCartStore((state) => state.closeCart);
  const items = useCartStore((state) => state.items);
  const updateQuantity = useCartStore((state) => state.updateQuantity);
  const removeItem = useCartStore((state) => state.removeItem);
  const setShopifyCartId = useCartStore((state) => state.setShopifyCartId);

  const currency = useCurrencyStore((state) => state.currency);

  const {
    autoDiscountUSD,
    nextTierRemainingUSD,
    nextTierAmountUSD,
    nextTierProgress,
    subtotal,
    discount,
    total,
  } = useCartTotals();

  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [liveInventory, setLiveInventory] = useState<Record<string, number>>({});
  const [stockNotice, setStockNotice] = useState<string | null>(null);

  const getMaxStockForItem = useCallback(
    (product: Product | undefined, size: string, inventoryOverride?: Record<string, number>) => {
      if (!product) return undefined;
      const variantId =
        product.shopifyVariantMap?.[size] || product.shopifyVariantMap?.[size.toUpperCase()];
      const source = inventoryOverride ?? liveInventory;
      if (variantId && typeof source[variantId] === "number") {
        return source[variantId];
      }
      return product.sizeInventory?.[size];
    },
    [liveInventory],
  );

  const syncCartWithLiveStock = useCallback(async () => {
    if (items.length === 0) return false;

    const variantIds = items
      .map((item) => {
        const product = products.find((p) => p.id === item.productId);
        return (
          product?.shopifyVariantMap?.[item.size] ||
          product?.shopifyVariantMap?.[item.size.toUpperCase()]
        );
      })
      .filter((id): id is string => Boolean(id));

    let fetchedInventory: Record<string, number> = {};
    if (variantIds.length > 0) {
      try {
        const res = await fetch("/api/shopify/stock-check", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ variantIds }),
        });
        if (res.ok) {
          const data = (await res.json()) as { inventory?: Record<string, number> };
          if (data.inventory) {
            fetchedInventory = data.inventory;
            setLiveInventory((prev) => ({ ...prev, ...data.inventory }));
          }
        }
      } catch {
        // Fall back gracefully to server-synced product inventory
      }
    }

    let adjusted = false;
    for (const item of items) {
      const product = products.find((p) => p.id === item.productId);
      const maxStock = getMaxStockForItem(product, item.size, {
        ...liveInventory,
        ...fetchedInventory,
      });
      if (maxStock !== undefined && item.quantity > maxStock) {
        updateQuantity(item.productId, item.size, maxStock, maxStock);
        adjusted = true;
      }
    }

    if (adjusted) {
      setStockNotice("Cart quantity was updated to match available stock.");
    }
    return adjusted;
  }, [items, products, liveInventory, getMaxStockForItem, updateQuantity]);

  useEffect(() => {
    if (!isOpen || items.length === 0) return;

    const variantIds = items
      .map((item) => {
        const product = products.find((p) => p.id === item.productId);
        return (
          product?.shopifyVariantMap?.[item.size] ||
          product?.shopifyVariantMap?.[item.size.toUpperCase()]
        );
      })
      .filter((id): id is string => Boolean(id));

    if (variantIds.length === 0) return;

    let cancelled = false;
    fetch("/api/shopify/stock-check", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ variantIds }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { inventory?: Record<string, number> } | null) => {
        if (cancelled || !data?.inventory) return;
        const nextInv = data.inventory;
        setLiveInventory((prev) => ({ ...prev, ...nextInv }));

        const latestItems = useCartStore.getState().items;
        let adjusted = false;
        for (const item of latestItems) {
          const product = products.find((p) => p.id === item.productId);
          const variantId =
            product?.shopifyVariantMap?.[item.size] ||
            product?.shopifyVariantMap?.[item.size.toUpperCase()];
          const maxStock =
            variantId && typeof nextInv[variantId] === "number"
              ? nextInv[variantId]
              : product?.sizeInventory?.[item.size];

          if (maxStock !== undefined && item.quantity > maxStock) {
            updateQuantity(item.productId, item.size, maxStock, maxStock);
            adjusted = true;
          }
        }

        if (adjusted) {
          setStockNotice("Cart quantity was updated to match available stock.");
        }
      })
      .catch(() => {
        // Ignore transient network errors and rely on synced catalog stock
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const handleShopifyCheckout = async () => {
    setIsCheckingOut(true);
    try {
      const wasAdjusted = await syncCartWithLiveStock();
      if (wasAdjusted) {
        setIsCheckingOut(false);
        return;
      }
      const latestItems = useCartStore.getState().items;
      const { checkoutUrl, cartId } = await createShopifyCheckoutSession(latestItems);
      setShopifyCartId(cartId);
      window.location.href = checkoutUrl;
    } catch {
      window.location.href = buildShopifyCheckoutUrl(useCartStore.getState().items);
    }
  };

  const handleCloseCart = () => {
    setStockNotice(null);
    closeCart();
  };

  const handleAddMoreItems = () => {
    handleCloseCart();
    const gallery = document.getElementById("gallery");
    if (gallery) {
      gallery.scrollIntoView({ behavior: "smooth" });
    }
  };

  const symbol = CURRENCY_SYMBOLS[currency];
  const isMaxDiscountUnlocked = items.length > 0 && nextTierRemainingUSD <= 0;

  return (
    <Sheet open={isOpen} onOpenChange={(open) => !open && handleCloseCart()}>
      <SheetContent className="flex flex-col h-full bg-white max-w-md w-full border-none">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-obsidian/5 p-6 shrink-0 pr-14">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-5 w-5 text-obsidian" strokeWidth={1.5} />
            <h3 className="font-serif text-lg tracking-wide text-obsidian">Your Trousseau</h3>
          </div>
        </div>

        {/* Highlighted Tiered Discount & Upsell Banner */}
        {items.length > 0 && (
          <div className="bg-gold/[0.06] px-6 py-4 border-b border-gold/15 shrink-0">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="inline-flex items-center gap-1.5 rounded-xs bg-gold px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.15em] text-alabaster">
                {isMaxDiscountUnlocked ? (
                  <CheckCircle2 className="h-3 w-3" />
                ) : (
                  <Sparkles className="h-3 w-3" />
                )}
                {isMaxDiscountUnlocked
                  ? `${formatPrice(autoDiscountUSD, currency)} Off Unlocked`
                  : `${formatPrice(autoDiscountUSD, currency)} Off Applied`}
              </span>
              {!isMaxDiscountUnlocked && (
                <button
                  type="button"
                  onClick={handleAddMoreItems}
                  className="shrink-0 border border-gold/40 bg-white px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-gold hover:bg-gold hover:text-alabaster transition-colors cursor-pointer"
                >
                  + Add Item
                </button>
              )}
            </div>

            {nextTierRemainingUSD > 0 ? (
              <p className="text-xs leading-snug text-obsidian/85">
                Add{" "}
                <span className="font-semibold text-gold">
                  {formatPrice(nextTierRemainingUSD, currency)}
                </span>{" "}
                more to unlock{" "}
                <span className="font-semibold text-obsidian">
                  {formatPrice(nextTierAmountUSD, currency)} OFF
                </span>{" "}
                on your order.
              </p>
            ) : (
              <p className="text-xs text-obsidian/80 tracking-wide">
                You&apos;re saving{" "}
                <span className="font-semibold text-gold">
                  {formatPrice(autoDiscountUSD, currency)}
                </span>{" "}
                on this order — applied at checkout.
              </p>
            )}

            {/* Visual Milestone Progress Bar */}
            <div className="mt-3">
              <div className="h-1.5 w-full bg-obsidian/10 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gold transition-all duration-500 rounded-full"
                  style={{ width: `${nextTierProgress}%` }}
                />
              </div>
              <div className="mt-1.5 flex items-center justify-between text-[9px] font-medium uppercase tracking-wider text-obsidian/55">
                <span className="text-gold font-semibold">
                  ✓ {formatPrice(TIER1_DISCOUNT_AMOUNT_INR, currency)} Off (₹1+)
                </span>
                <span className={isMaxDiscountUnlocked ? "text-gold font-semibold" : ""}>
                  {isMaxDiscountUnlocked ? "✓ " : ""}
                  {formatPrice(TIER2_DISCOUNT_AMOUNT_INR, currency)} Off (₹1,500+)
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Stock adjustment notice */}
        {stockNotice && (
          <div className="flex items-center gap-2 bg-amber-50 px-6 py-2.5 border-b border-amber-200 text-[11px] font-medium text-amber-900 shrink-0">
            <AlertCircle className="h-3.5 w-3.5 shrink-0 text-amber-700" />
            <span>{stockNotice}</span>
          </div>
        )}

        {/* Cart items list */}
        <div className="flex-1 overflow-y-auto px-6 py-4">
          {items.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center">
              <ShoppingBag className="h-12 w-12 text-obsidian/20 stroke-1 mb-4" />
              <p className="font-serif text-base text-obsidian/70">Your cart is empty</p>
              <p className="text-xs text-obsidian/45 max-w-[240px] mt-2 leading-relaxed">
                Add beautiful garments from our curated collections to enjoy flat ₹100–₹150 off automatically.
              </p>
              <button
                onClick={closeCart}
                className="mt-6 border border-obsidian bg-obsidian text-alabaster px-6 py-2.5 text-xs font-semibold uppercase tracking-widest hover:bg-gold hover:border-gold hover:text-obsidian transition-colors cursor-pointer"
              >
                Explore Works
              </button>
            </div>
          ) : (
            <div className="divide-y divide-obsidian/5">
              {items.map((item, idx) => {
                const product = products.find((p) => p.id === item.productId);
                if (!product) return null;

                const maxStock = getMaxStockForItem(product, item.size);
                const atMaxStock = maxStock !== undefined && item.quantity >= maxStock;

                return (
                  <div
                    key={`${item.productId}-${item.size}-${idx}`}
                    className="flex gap-4 py-4 first:pt-0 last:pb-0"
                  >
                    {/* Item Image */}
                    <div className="relative h-24 w-18 shrink-0 overflow-hidden bg-alabaster border border-obsidian/5">
                      <Image
                        src={product.images[0]}
                        alt={product.name}
                        fill
                        className="object-cover"
                        sizes="72px"
                      />
                    </div>

                    {/* Item Details */}
                    <div className="flex flex-col justify-between flex-1">
                      <div>
                        <div className="flex justify-between items-start gap-2">
                          <h4 className="font-serif text-sm font-light text-obsidian leading-snug line-clamp-2">
                            {product.name}
                          </h4>
                          <button
                            onClick={() => removeItem(item.productId, item.size)}
                            className="text-obsidian/40 hover:text-red-600 transition-colors cursor-pointer"
                            aria-label="Remove item"
                          >
                            <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                          </button>
                        </div>
                        <div className="flex items-center gap-2 mt-1">
                          <p className="text-[10px] text-obsidian/50 uppercase tracking-widest">
                            Size: {item.size}
                          </p>
                          {maxStock !== undefined && maxStock <= 5 && (
                            <span className="text-[10px] font-medium text-gold">
                              • {maxStock === 1 ? "Only 1 in stock" : `Only ${maxStock} left`}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Quantity Controls & Price */}
                      <div className="flex justify-between items-end mt-2">
                        <div className="flex items-center border border-obsidian/10 bg-alabaster">
                          <button
                            onClick={() => {
                              setStockNotice(null);
                              updateQuantity(item.productId, item.size, item.quantity - 1, maxStock);
                            }}
                            className="p-1.5 text-obsidian/60 hover:text-obsidian cursor-pointer"
                            aria-label="Decrease quantity"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="px-2 text-xs font-semibold text-obsidian min-w-4 text-center">
                            {item.quantity}
                          </span>
                          <button
                            onClick={() => {
                              if (atMaxStock) return;
                              setStockNotice(null);
                              updateQuantity(item.productId, item.size, item.quantity + 1, maxStock);
                            }}
                            disabled={atMaxStock}
                            title={atMaxStock ? `Only ${maxStock} in stock` : "Increase quantity"}
                            className={`p-1.5 transition-colors ${
                              atMaxStock
                                ? "text-obsidian/25 cursor-not-allowed"
                                : "text-obsidian/60 hover:text-obsidian cursor-pointer"
                            }`}
                            aria-label="Increase quantity"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>

                        <span className="text-xs font-semibold text-gold">
                          {formatPrice(getProductPrice(product, item.size) * item.quantity, currency)}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer Totals & Checkout */}
        {items.length > 0 && (
          <div className="border-t border-obsidian/10 p-6 bg-alabaster shrink-0">
            {/* Highlighted Discount Pill */}
            {discount > 0 && (
              <div className="mb-4 flex items-center justify-between border border-gold/25 bg-white px-3.5 py-2.5 shadow-2xs">
                <span className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-gold">
                  <Tag className="h-3.5 w-3.5" />
                  Order Discount
                </span>
                <span className="text-xs font-bold text-gold">
                  -{symbol}
                  {discount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </span>
              </div>
            )}

            {/* Calculations */}
            <div className="space-y-2 text-xs text-obsidian/75">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>
                  {symbol}
                  {subtotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-gold font-medium">
                  <span>Instant Savings</span>
                  <span>
                    -{symbol}
                    {discount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </span>
                </div>
              )}
              <div className="border-t border-obsidian/10 pt-3 flex items-baseline justify-between text-sm font-semibold text-obsidian">
                <span>Total</span>
                <div className="flex items-baseline gap-2">
                  {discount > 0 && (
                    <span className="text-xs font-normal text-obsidian/45 line-through">
                      {symbol}
                      {subtotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </span>
                  )}
                  <span className="text-base font-bold text-obsidian">
                    {symbol}
                    {total.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </span>
                </div>
              </div>
            </div>

            {/* Checkout Actions */}
            <div className="mt-5 space-y-3">
              <button
                onClick={handleShopifyCheckout}
                disabled={isCheckingOut}
                className="w-full h-12 bg-obsidian text-alabaster text-xs font-semibold uppercase tracking-[0.2em] flex items-center justify-center gap-2 hover:bg-gold hover:text-alabaster transition-all shadow-md active:scale-[0.99] disabled:opacity-75 cursor-pointer"
              >
                {isCheckingOut ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Preparing Checkout...
                  </>
                ) : (
                  <>
                    <ShieldCheck className="h-4 w-4" /> Secure Checkout (Cashfree & COD)
                  </>
                )}
              </button>
              <p className="text-[9px] text-center text-obsidian/50 tracking-widest uppercase">
                Free Prepaid Shipping • ₹99 on COD • Calculated at Checkout
              </p>
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
