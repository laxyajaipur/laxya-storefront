import { CartItem } from "@/types";
import { getCatalogProductById } from "@/stores/catalog-store";

export const SHOPIFY_STORE_DOMAIN =
  process.env.NEXT_PUBLIC_SHOPIFY_STORE_DOMAIN || "1tbkg0-f9.myshopify.com";

export const SHOPIFY_STOREFRONT_ACCESS_TOKEN =
  process.env.NEXT_PUBLIC_SHOPIFY_STOREFRONT_ACCESS_TOKEN || "a417a4bd0473a6526f9181b748c33500";

// Default fallback variant ID for items that haven't been assigned an individual Shopify variant yet
export const DEFAULT_SHOPIFY_VARIANT_ID = "69084288450929";

function resolveVariantId(item: CartItem): string {
  const product = getCatalogProductById(item.productId);

  return (
    product?.shopifyVariantMap?.[item.size] ||
    product?.shopifyVariantMap?.[item.size.toUpperCase()] ||
    (product?.shopifyVariantMap ? Object.values(product.shopifyVariantMap)[0] : null) ||
    DEFAULT_SHOPIFY_VARIANT_ID
  );
}

/**
 * Builds a direct Shopify Checkout Permalink:
 * Format: https://{store}.myshopify.com/cart/{variantId}:{quantity}
 */
export function buildShopifyCheckoutUrl(items: CartItem[]): string {
  if (!items || items.length === 0) {
    return `https://${SHOPIFY_STORE_DOMAIN}`;
  }

  const lineItems = items.map((item) => `${resolveVariantId(item)}:${item.quantity}`);
  return `https://${SHOPIFY_STORE_DOMAIN}/cart/${lineItems.join(",")}`;
}

export interface ShopifyCheckoutSession {
  checkoutUrl: string;
  cartId: string | null;
}

/**
 * Creates a dynamic checkout session via Shopify Storefront GraphQL API.
 * Returns both the checkout URL and cart ID so we can detect completed orders when the user returns.
 */
export async function createShopifyCheckoutSession(
  items: CartItem[],
  discountCodes?: string[],
): Promise<ShopifyCheckoutSession> {
  const lines = items.map((item) => ({
    merchandiseId: `gid://shopify/ProductVariant/${resolveVariantId(item)}`,
    quantity: item.quantity,
  }));

  const normalizedCodes = (discountCodes || [])
    .map((code) => code.trim())
    .filter(Boolean);

  const query = `
    mutation createCart($input: CartInput!) {
      cartCreate(input: $input) {
        cart {
          id
          checkoutUrl
        }
        userErrors {
          field
          message
        }
      }
    }
  `;

  try {
    const response = await fetch(`https://${SHOPIFY_STORE_DOMAIN}/api/2024-01/graphql.json`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Shopify-Storefront-Access-Token": SHOPIFY_STOREFRONT_ACCESS_TOKEN,
      },
      body: JSON.stringify({
        query,
        variables: {
          input: {
            lines,
            ...(normalizedCodes.length > 0 ? { discountCodes: normalizedCodes } : {}),
          },
        },
      }),
    });

    const json = await response.json();
    const cart = json.data?.cartCreate?.cart;

    if (cart?.checkoutUrl) {
      return {
        checkoutUrl: cart.checkoutUrl,
        cartId: cart.id || null,
      };
    }
  } catch (error) {
    console.warn("Storefront API cartCreate failed, falling back to permalink", error);
  }

  // Graceful fallback to cart permalink
  return {
    checkoutUrl: buildShopifyCheckoutUrl(items),
    cartId: null,
  };
}

/**
 * Convenience wrapper returning only the checkout URL.
 */
export async function createShopifyCheckout(items: CartItem[]): Promise<string> {
  const session = await createShopifyCheckoutSession(items);
  return session.checkoutUrl;
}

/**
 * Checks Shopify Storefront API to see whether a checkout cart has already been completed.
 * Once a customer completes checkout on Shopify, the Cart lookup returns null (or totalQuantity === 0).
 */
export async function isShopifyCartCompleted(cartId: string): Promise<boolean> {
  if (!cartId) return false;

  const query = `
    query getCart($id: ID!) {
      cart(id: $id) {
        id
        totalQuantity
      }
    }
  `;

  try {
    const response = await fetch(`https://${SHOPIFY_STORE_DOMAIN}/api/2024-01/graphql.json`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Shopify-Storefront-Access-Token": SHOPIFY_STOREFRONT_ACCESS_TOKEN,
      },
      body: JSON.stringify({
        query,
        variables: { id: cartId },
      }),
    });

    if (!response.ok) return false;

    const json = await response.json();
    if (json.errors?.length || !json.data) return false;

    return json.data.cart === null || json.data.cart.totalQuantity === 0;
  } catch {
    return false;
  }
}
