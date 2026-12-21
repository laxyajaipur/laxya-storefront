"use client";

import { useCatalogProducts } from "@/components/catalog-provider";
import {
  calculateOrderDiscountBase,
  calculateShippingBaseAmount,
  convertFromUSD,
  FREE_SHIPPING_THRESHOLD_USD,
  getProductPrice,
} from "@/lib/currency";
import { useCartStore } from "@/stores/cart-store";
import { useCurrencyStore } from "@/stores/currency-store";

export function useCartTotals() {
  const products = useCatalogProducts();
  const items = useCartStore((state) => state.items);
  const discountPercent = useCartStore((state) => state.discountPercent);
  const currency = useCurrencyStore((state) => state.currency);

  const subtotalUSD = items.reduce((total, item) => {
    const product = products.find((p) => p.id === item.productId);
    if (!product) return total;
    return total + getProductPrice(product, item.size) * item.quantity;
  }, 0);

  const {
    discountBase: discountUSD,
    autoDiscountBase: autoDiscountUSD,
    isAutoDiscount,
    nextTierRemainingBase: nextTierRemainingUSD,
    nextTierAmountBase: nextTierAmountUSD,
    nextTierProgress,
  } = calculateOrderDiscountBase(subtotalUSD, discountPercent);

  const taxableUSD = Math.max(0, subtotalUSD - discountUSD);
  const taxUSD = 0;
  const shippingUSD = calculateShippingBaseAmount(subtotalUSD);
  const totalUSD = taxableUSD + taxUSD + shippingUSD;

  const freeShippingProgress =
    FREE_SHIPPING_THRESHOLD_USD <= 0
      ? 100
      : Math.min(100, (subtotalUSD / FREE_SHIPPING_THRESHOLD_USD) * 100);

  return {
    subtotalUSD,
    discountUSD,
    autoDiscountUSD,
    isAutoDiscount,
    nextTierRemainingUSD,
    nextTierAmountUSD,
    nextTierProgress,
    taxUSD,
    shippingUSD,
    totalUSD,
    freeShippingProgress,
    freeShippingRemainingUSD:
      FREE_SHIPPING_THRESHOLD_USD <= 0
        ? 0
        : Math.max(0, FREE_SHIPPING_THRESHOLD_USD - subtotalUSD),
    subtotal: convertFromUSD(subtotalUSD, currency),
    discount: convertFromUSD(discountUSD, currency),
    autoDiscount: convertFromUSD(autoDiscountUSD, currency),
    tax: convertFromUSD(taxUSD, currency),
    shipping: convertFromUSD(shippingUSD, currency),
    total: convertFromUSD(totalUSD, currency),
    currency,
  };
}
