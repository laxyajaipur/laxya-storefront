import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import {
  SHOPIFY_MEDIA_CACHE_TAG,
  SHOPIFY_PRODUCTS_CACHE_TAG,
} from "@/lib/shopify-server";

function verifyShopifyHmac(rawBody: string, hmacHeader: string | null, secret: string): boolean {
  if (!hmacHeader) return false;
  const digest = crypto
    .createHmac("sha256", secret)
    .update(rawBody, "utf8")
    .digest("base64");

  const expectedBuf = Buffer.from(digest);
  const receivedBuf = Buffer.from(hmacHeader);
  if (expectedBuf.length !== receivedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, receivedBuf);
}

function triggerCatalogRevalidation() {
  revalidateTag(SHOPIFY_PRODUCTS_CACHE_TAG, "max");
  revalidateTag(SHOPIFY_MEDIA_CACHE_TAG, "max");
  revalidatePath("/");
}

export async function POST(request: Request) {
  const rawBody = await request.text();
  const webhookSecret = process.env.SHOPIFY_WEBHOOK_SECRET;
  const revalidateSecret = process.env.REVALIDATE_SECRET;

  const url = new URL(request.url);
  const querySecret = url.searchParams.get("secret");
  const shopifyHmac = request.headers.get("x-shopify-hmac-sha256");

  if (webhookSecret && shopifyHmac) {
    if (!verifyShopifyHmac(rawBody, shopifyHmac, webhookSecret)) {
      return NextResponse.json({ error: "Invalid Shopify HMAC signature" }, { status: 401 });
    }
  } else if (revalidateSecret) {
    if (querySecret !== revalidateSecret) {
      return NextResponse.json({ error: "Invalid revalidation secret" }, { status: 401 });
    }
  }

  triggerCatalogRevalidation();

  return NextResponse.json({
    revalidated: true,
    tag: SHOPIFY_PRODUCTS_CACHE_TAG,
    timestamp: new Date().toISOString(),
  });
}

export async function GET(request: Request) {
  const revalidateSecret = process.env.REVALIDATE_SECRET;
  if (revalidateSecret) {
    const url = new URL(request.url);
    if (url.searchParams.get("secret") !== revalidateSecret) {
      return NextResponse.json({ error: "Invalid revalidation secret" }, { status: 401 });
    }
  }

  triggerCatalogRevalidation();

  return NextResponse.json({
    revalidated: true,
    tag: SHOPIFY_PRODUCTS_CACHE_TAG,
    timestamp: new Date().toISOString(),
  });
}
