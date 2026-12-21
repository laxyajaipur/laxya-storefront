import type { Currency, Product } from "@/types";

export const CURRENCY_SYMBOLS: Record<Currency, string> = {
  USD: "$",
  EUR: "€",
  INR: "₹",
  GBP: "£",
};

export const EXCHANGE_RATES: Record<Currency, number> = {
  USD: 1 / 83.5,
  EUR: 0.92 / 83.5,
  INR: 1,
  GBP: 0.79 / 83.5,
};

export const FREE_SHIPPING_THRESHOLD_USD = 0;
export const STANDARD_SHIPPING_RATE_INR = 0;

export const TIER1_DISCOUNT_MIN_INR = 1;
export const TIER1_DISCOUNT_AMOUNT_INR = 100;
export const TIER2_DISCOUNT_MIN_INR = 1500;
export const TIER2_DISCOUNT_AMOUNT_INR = 150;

export function calculateShippingBaseAmount(subtotalBase: number): number {
  if (
    FREE_SHIPPING_THRESHOLD_USD <= 0 ||
    subtotalBase >= FREE_SHIPPING_THRESHOLD_USD ||
    subtotalBase <= 0
  ) {
    return 0;
  }
  return STANDARD_SHIPPING_RATE_INR;
}

export function calculateOrderDiscountBase(
  subtotalBase: number,
  promoDiscountPercent = 0,
): {
  discountBase: number;
  autoDiscountBase: number;
  isAutoDiscount: boolean;
  nextTierRemainingBase: number;
  nextTierAmountBase: number;
  nextTierProgress: number;
} {
  if (subtotalBase <= 0) {
    return {
      discountBase: 0,
      autoDiscountBase: 0,
      isAutoDiscount: false,
      nextTierRemainingBase: TIER1_DISCOUNT_MIN_INR,
      nextTierAmountBase: TIER1_DISCOUNT_AMOUNT_INR,
      nextTierProgress: 0,
    };
  }

  let autoDiscountBase = 0;
  if (subtotalBase >= TIER2_DISCOUNT_MIN_INR) {
    autoDiscountBase = Math.min(subtotalBase, TIER2_DISCOUNT_AMOUNT_INR);
  } else if (subtotalBase >= TIER1_DISCOUNT_MIN_INR) {
    autoDiscountBase = Math.min(subtotalBase, TIER1_DISCOUNT_AMOUNT_INR);
  }

  const promoDiscountBase = subtotalBase * (promoDiscountPercent / 100);
  const isAutoDiscount = autoDiscountBase >= promoDiscountBase;
  const discountBase = Math.max(autoDiscountBase, promoDiscountBase);

  const nextTierRemainingBase =
    subtotalBase < TIER2_DISCOUNT_MIN_INR
      ? Math.max(0, TIER2_DISCOUNT_MIN_INR - subtotalBase)
      : 0;

  return {
    discountBase,
    autoDiscountBase,
    isAutoDiscount,
    nextTierRemainingBase,
    nextTierAmountBase: TIER2_DISCOUNT_AMOUNT_INR,
    nextTierProgress: Math.min(100, (subtotalBase / TIER2_DISCOUNT_MIN_INR) * 100),
  };
}

export function convertFromUSD(amountUSD: number, currency: Currency): number {
  return amountUSD * EXCHANGE_RATES[currency];
}

export function formatPrice(amountUSD: number, currency: Currency): string {
  const converted = convertFromUSD(amountUSD, currency);
  const symbol = CURRENCY_SYMBOLS[currency];

  if (currency === "INR") {
    return `${symbol}${Math.round(converted).toLocaleString("en-IN")}`;
  }

  return `${symbol}${converted.toFixed(2)}`;
}

export function getProductPrice(product: Product, size?: string): number {
  if (size && product.sizePrices) {
    const exact = product.sizePrices[size] ?? product.sizePrices[size.toUpperCase()];
    if (typeof exact === "number" && exact > 0) {
      return exact;
    }
  }
  return product.priceUSD;
}
