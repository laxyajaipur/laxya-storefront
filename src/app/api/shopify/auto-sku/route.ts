import { NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import {
  assignMissingSkusForProduct,
  verifyShopifyWebhookRequest,
} from "@/lib/shopify-admin";
import { SHOPIFY_PRODUCTS_CACHE_TAG } from "@/lib/shopify-server";

interface ShopifyWebhookVariant {
  id?: number | string;
  sku?: string | null;
}

interface ShopifyProductWebhookPayload {
  id?: number | string;
  admin_graphql_api_id?: string;
  title?: string;
  variants?: ShopifyWebhookVariant[];
}

function isAuthorizedRequest(
  rawBody: string,
  request: Request,
): { ok: boolean; reason?: string } {
  const hmacHeader = request.headers.get("x-shopify-hmac-sha256");
  if (hmacHeader) {
    if (!verifyShopifyWebhookRequest(rawBody, hmacHeader)) {
      return { ok: false, reason: "Invalid Shopify HMAC signature" };
    }

    const expectedDomain = (
      process.env.NEXT_PUBLIC_SHOPIFY_STORE_DOMAIN || "1tbkg0-f9.myshopify.com"
    )
      .trim()
      .toLowerCase();
    const shopDomain = request.headers
      .get("x-shopify-shop-domain")
      ?.trim()
      .toLowerCase();

    if (shopDomain && shopDomain !== expectedDomain) {
      return { ok: false, reason: "Unexpected Shopify shop domain" };
    }

    return { ok: true };
  }

  const revalidateSecret = process.env.REVALIDATE_SECRET?.trim();
  const url = new URL(request.url);
  const providedSecret =
    request.headers.get("x-revalidate-secret")?.trim() ||
    url.searchParams.get("secret")?.trim();

  if (revalidateSecret && providedSecret === revalidateSecret) {
    return { ok: true };
  }

  return { ok: false, reason: "Missing or invalid authorization" };
}

export async function POST(request: Request) {
  const rawBody = await request.text();
  const auth = isAuthorizedRequest(rawBody, request);

  if (!auth.ok) {
    return NextResponse.json(
      { error: auth.reason || "Unauthorized" },
      { status: 401 },
    );
  }

  let payload: ShopifyProductWebhookPayload;
  try {
    payload = JSON.parse(rawBody) as ShopifyProductWebhookPayload;
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON webhook payload" },
      { status: 400 },
    );
  }

  const productRef = payload.admin_graphql_api_id || payload.id;
  if (!productRef) {
    return NextResponse.json(
      { error: "Webhook payload missing product id" },
      { status: 400 },
    );
  }

  // Fast-path loop guard: skip Admin API call when webhook already includes SKUs for every variant.
  if (
    Array.isArray(payload.variants) &&
    payload.variants.length > 0 &&
    payload.variants.every((variant) => Boolean(variant.sku && variant.sku.trim()))
  ) {
    return NextResponse.json({
      status: "skipped",
      productId: String(productRef),
      reason: "All variants already have SKUs",
    });
  }

  try {
    const result = await assignMissingSkusForProduct(productRef);

    if (result.status === "updated") {
      revalidateTag(SHOPIFY_PRODUCTS_CACHE_TAG, "max");
      revalidatePath("/");
    }

    return NextResponse.json(result);
  } catch (error) {
    console.error("[shopify/auto-sku] Error assigning SKUs:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to assign product SKUs",
      },
      { status: 500 },
    );
  }
}
