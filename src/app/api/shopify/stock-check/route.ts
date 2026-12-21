import { NextResponse } from "next/server";
import { fetchVariantStockByNumericIds } from "@/lib/shopify-admin";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { variantIds?: unknown };
    const variantIds = Array.isArray(body.variantIds)
      ? body.variantIds.filter((id): id is string => typeof id === "string")
      : [];

    if (variantIds.length === 0) {
      return NextResponse.json({ inventory: {} });
    }

    const inventory = await fetchVariantStockByNumericIds(variantIds);
    return NextResponse.json({ inventory });
  } catch (error) {
    console.warn("[shopify/stock-check] Failed to check live stock:", error);
    return NextResponse.json({ inventory: {} });
  }
}
