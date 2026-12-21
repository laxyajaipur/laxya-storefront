import { NextResponse } from "next/server";
import { fetchVariantStockByNumericIds } from "@/lib/shopify-admin";

const SHOPIFY_STORE_DOMAIN =
  process.env.NEXT_PUBLIC_SHOPIFY_STORE_DOMAIN || "1tbkg0-f9.myshopify.com";
const SHOPIFY_STOREFRONT_ACCESS_TOKEN =
  process.env.NEXT_PUBLIC_SHOPIFY_STOREFRONT_ACCESS_TOKEN ||
  "a417a4bd0473a6526f9181b748c33500";
const PROBE_QUANTITY = 99;

function extractNumericId(gid: string): string {
  const parts = gid.split("/");
  return parts[parts.length - 1] || gid;
}

async function fetchStorefrontStockFallback(
  variantIds: string[],
): Promise<Record<string, number>> {
  const uniqueIds = Array.from(
    new Set(variantIds.map((id) => id.trim()).filter(Boolean)),
  ).slice(0, 25);

  if (uniqueIds.length === 0) return {};

  const query = `
    mutation ProbeVariantStock($lines: [CartLineInput!]!) {
      cartCreate(input: { lines: $lines }) {
        cart {
          lines(first: 25) {
            nodes {
              quantity
              merchandise {
                ... on ProductVariant {
                  id
                }
              }
            }
          }
        }
      }
    }
  `;

  const res = await fetch(
    `https://${SHOPIFY_STORE_DOMAIN}/api/2025-01/graphql.json`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Shopify-Storefront-Access-Token": SHOPIFY_STOREFRONT_ACCESS_TOKEN,
      },
      body: JSON.stringify({
        query,
        variables: {
          lines: uniqueIds.map((id) => ({
            merchandiseId: id.startsWith("gid://")
              ? id
              : `gid://shopify/ProductVariant/${id}`,
            quantity: PROBE_QUANTITY,
          })),
        },
      }),
      cache: "no-store",
    },
  );

  if (!res.ok) return {};
  const json = (await res.json()) as {
    data?: {
      cartCreate?: {
        cart?: {
          lines?: {
            nodes?: Array<{
              quantity: number;
              merchandise?: { id?: string } | null;
            }>;
          };
        } | null;
      };
    };
  };

  const result: Record<string, number> = {};
  for (const line of json.data?.cartCreate?.cart?.lines?.nodes || []) {
    const gid = line.merchandise?.id;
    if (!gid) continue;
    if (typeof line.quantity === "number" && line.quantity < PROBE_QUANTITY) {
      result[extractNumericId(gid)] = Math.max(0, line.quantity);
    }
  }
  return result;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { variantIds?: unknown };
    const variantIds = Array.from(
      new Set(
        (Array.isArray(body.variantIds) ? body.variantIds : [])
          .filter((id): id is string => typeof id === "string")
          .map((id) => id.trim())
          .filter(Boolean),
      ),
    );

    if (variantIds.length === 0) {
      return NextResponse.json({ inventory: {} });
    }

    let inventory: Record<string, number> = {};
    try {
      inventory = await fetchVariantStockByNumericIds(variantIds);
    } catch {
      inventory = {};
    }

    if (Object.keys(inventory).length === 0) {
      inventory = await fetchStorefrontStockFallback(variantIds);
    }

    return NextResponse.json({ inventory });
  } catch (error) {
    console.warn("[shopify/stock-check] Failed to check live stock:", error);
    return NextResponse.json({ inventory: {} });
  }
}
