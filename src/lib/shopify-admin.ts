import crypto from "node:crypto";

const DEFAULT_SHOPIFY_DOMAIN = "1tbkg0-f9.myshopify.com";
const ADMIN_API_VERSION = "2025-01";

const TITLE_STOP_WORDS = new Set([
  "WITH",
  "AND",
  "THE",
  "FOR",
  "OF",
  "IN",
  "ON",
  "STYLE",
  "SET",
  "WEAR",
  "ETHNIC",
]);

interface ShopifyAdminVariant {
  id: string;
  title: string;
  sku: string | null;
}

interface ShopifyAdminProduct {
  id: string;
  title: string;
  handle: string;
  variants: {
    nodes: ShopifyAdminVariant[];
  };
}

export interface AutoSkuResult {
  status: "updated" | "skipped";
  productId: string;
  productTitle?: string;
  baseSku?: string;
  assignedVariants: Array<{
    id: string;
    size: string;
    sku: string;
  }>;
  reason?: string;
}

function getShopifyConfig() {
  const domain =
    process.env.NEXT_PUBLIC_SHOPIFY_STORE_DOMAIN || DEFAULT_SHOPIFY_DOMAIN;
  const clientId = process.env.SHOPIFY_CLIENT_ID;
  const clientSecret = process.env.SHOPIFY_CLIENT_SECRET;
  const directAdminToken = process.env.SHOPIFY_ADMIN_ACCESS_TOKEN;

  return { domain, clientId, clientSecret, directAdminToken };
}

export function verifyShopifyWebhookRequest(
  rawBody: string,
  hmacHeader: string | null,
): boolean {
  if (!hmacHeader) return false;

  const secrets = [
    process.env.SHOPIFY_WEBHOOK_SECRET,
    process.env.SHOPIFY_CLIENT_SECRET,
  ].filter((value): value is string => Boolean(value && value.trim()));

  if (secrets.length === 0) return false;

  const receivedBuf = Buffer.from(hmacHeader, "utf8");

  return secrets.some((secret) => {
    const digest = crypto
      .createHmac("sha256", secret.trim())
      .update(rawBody, "utf8")
      .digest("base64");
    const expectedBuf = Buffer.from(digest, "utf8");
    return (
      expectedBuf.length === receivedBuf.length &&
      crypto.timingSafeEqual(expectedBuf, receivedBuf)
    );
  });
}

async function getAdminAccessToken(): Promise<{ domain: string; token: string }> {
  const { domain, clientId, clientSecret, directAdminToken } = getShopifyConfig();

  if (directAdminToken) {
    return { domain, token: directAdminToken };
  }

  if (!clientId || !clientSecret) {
    throw new Error(
      "Missing SHOPIFY_CLIENT_ID or SHOPIFY_CLIENT_SECRET for Shopify Admin API",
    );
  }

  const res = await fetch(`https://${domain}/admin/oauth/access_token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: "client_credentials",
    }),
    cache: "no-store",
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Shopify Admin OAuth failed (${res.status}): ${text}`);
  }

  const data = (await res.json()) as { access_token?: string };
  if (!data.access_token) {
    throw new Error("Shopify Admin OAuth response missing access_token");
  }

  return { domain, token: data.access_token };
}

async function adminGraphql<T>(
  domain: string,
  token: string,
  query: string,
  variables: Record<string, unknown> = {},
): Promise<T> {
  const res = await fetch(
    `https://${domain}/admin/api/${ADMIN_API_VERSION}/graphql.json`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Shopify-Access-Token": token,
      },
      body: JSON.stringify({ query, variables }),
      cache: "no-store",
    },
  );

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Shopify Admin GraphQL error (${res.status}): ${text}`);
  }

  const json = (await res.json()) as {
    data?: T;
    errors?: Array<{ message: string }>;
  };

  if (json.errors?.length) {
    throw new Error(
      `Shopify Admin GraphQL query errors: ${JSON.stringify(json.errors)}`,
    );
  }

  if (!json.data) {
    throw new Error("Shopify Admin GraphQL returned empty data");
  }

  return json.data;
}

function parseSkuParts(sku: string | null | undefined): {
  basePrefix: string;
  code: string;
  number: number;
} | null {
  if (!sku) return null;
  const match = sku
    .trim()
    .toUpperCase()
    .match(/^(LX-([A-Z]+)-(\d+))/);
  if (!match) return null;
  const number = Number.parseInt(match[3], 10);
  if (!Number.isFinite(number)) return null;
  return {
    basePrefix: match[1],
    code: match[2],
    number,
  };
}

export function normalizeSizeToken(variantTitle: string | null | undefined): string {
  const raw = (variantTitle || "FS").trim().toUpperCase();
  if (raw === "DEFAULT TITLE" || raw === "FREE SIZE") return "FS";
  return raw.replace(/[^A-Z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "FS";
}

export function generateUniqueProductCode(
  title: string,
  usedCodes: Set<string>,
): string {
  const rawWords = title
    .toUpperCase()
    .replace(/[^A-Z\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);

  const meaningful = rawWords.filter((word) => !TITLE_STOP_WORDS.has(word));
  const words = meaningful.length >= 2 ? meaningful : rawWords;
  const joinedLetters = words.join("") || "LXA";

  const candidates: string[] = [];

  // Prefer 3-word initials (e.g., "Royal Kota Suit" -> "RKS")
  if (words.length >= 3) {
    candidates.push(`${words[0][0]}${words[1][0]}${words[2][0]}`);
  }

  // Two words: first initials + remaining letters of words (e.g., "Festive Anarkali" -> "FAN")
  if (words.length >= 2) {
    for (const second of words.slice(1)) {
      for (const ch of second.slice(1)) {
        candidates.push(`${words[0][0]}${words[1][0]}${ch}`);
      }
    }
    for (const ch of words[0].slice(1)) {
      candidates.push(`${words[0][0]}${ch}${words[1][0]}`);
    }
  }

  // Fallback across all letters in title
  if (joinedLetters.length >= 3) {
    for (let i = 0; i < joinedLetters.length - 2; i++) {
      candidates.push(joinedLetters.slice(i, i + 3));
    }
  }

  const primaryTwo = joinedLetters.slice(0, 2).padEnd(2, "X");
  for (let code = 65; code <= 90; code++) {
    candidates.push(`${primaryTwo}${String.fromCharCode(code)}`);
  }

  for (const candidate of candidates) {
    const clean = candidate.replace(/[^A-Z]/g, "").slice(0, 3);
    if (clean.length === 3 && !usedCodes.has(clean)) {
      return clean;
    }
  }

  // Guaranteed deterministic fallback across A-Z triplets
  for (let a = 65; a <= 90; a++) {
    for (let b = 65; b <= 90; b++) {
      for (let c = 65; c <= 90; c++) {
        const fallback =
          String.fromCharCode(a) +
          String.fromCharCode(b) +
          String.fromCharCode(c);
        if (!usedCodes.has(fallback)) return fallback;
      }
    }
  }

  return "PRD";
}

async function fetchProductById(
  domain: string,
  token: string,
  productGid: string,
): Promise<ShopifyAdminProduct | null> {
  const data = await adminGraphql<{ product: ShopifyAdminProduct | null }>(
    domain,
    token,
    `
      query GetProduct($id: ID!) {
        product(id: $id) {
          id
          title
          handle
          variants(first: 50) {
            nodes {
              id
              title
              sku
            }
          }
        }
      }
    `,
    { id: productGid },
  );

  return data.product;
}

async function fetchExistingSkuInventory(domain: string, token: string) {
  type ListProductSkusResponse = {
    products: {
      pageInfo: { hasNextPage: boolean; endCursor: string | null };
      nodes: ShopifyAdminProduct[];
    };
  };

  let cursor: string | null = null;
  const usedCodes = new Set<string>();
  const existingVariantSkus = new Set<string>();
  let maxNumber = 0;

  while (true) {
    const data: ListProductSkusResponse =
      await adminGraphql<ListProductSkusResponse>(
        domain,
        token,
        `
          query ListProductSkus($cursor: String) {
            products(first: 100, after: $cursor) {
              pageInfo { hasNextPage endCursor }
              nodes {
                id
                title
                handle
                variants(first: 50) {
                  nodes {
                    id
                    title
                    sku
                  }
                }
              }
            }
          }
        `,
        { cursor },
      );

    for (const product of data.products.nodes) {
      for (const variant of product.variants.nodes) {
        const rawSku = variant.sku?.trim();
        if (!rawSku) continue;

        existingVariantSkus.add(rawSku.toUpperCase());
        const parsed = parseSkuParts(rawSku);
        if (parsed) {
          usedCodes.add(parsed.code);
          if (parsed.number > maxNumber) {
            maxNumber = parsed.number;
          }
        }
      }
    }

    if (!data.products.pageInfo.hasNextPage) break;
    cursor = data.products.pageInfo.endCursor;
  }

  return { usedCodes, existingVariantSkus, maxNumber };
}

export async function assignMissingSkusForProduct(
  numericOrGid: string | number,
): Promise<AutoSkuResult> {
  const productGid = String(numericOrGid).startsWith("gid://")
    ? String(numericOrGid)
    : `gid://shopify/Product/${numericOrGid}`;

  const { domain, token } = await getAdminAccessToken();
  const product = await fetchProductById(domain, token, productGid);

  if (!product) {
    return {
      status: "skipped",
      productId: productGid,
      assignedVariants: [],
      reason: "Product not found in Shopify",
    };
  }

  const missingVariants = product.variants.nodes.filter(
    (variant) => !variant.sku || !variant.sku.trim(),
  );

  if (missingVariants.length === 0) {
    return {
      status: "skipped",
      productId: product.id,
      productTitle: product.title,
      assignedVariants: [],
      reason: "All variants already have SKUs",
    };
  }

  const { usedCodes, existingVariantSkus, maxNumber } =
    await fetchExistingSkuInventory(domain, token);

  let baseSku: string | null = null;
  for (const variant of product.variants.nodes) {
    const parsed = parseSkuParts(variant.sku);
    if (parsed) {
      baseSku = parsed.basePrefix;
      break;
    }
  }

  if (!baseSku) {
    const nextNumber = maxNumber + 1;
    const paddedNumber = String(nextNumber).padStart(3, "0");
    const code = generateUniqueProductCode(product.title, usedCodes);
    baseSku = `LX-${code}-${paddedNumber}`;
  }

  const assignedVariants = missingVariants.map((variant) => {
    const sizeToken = normalizeSizeToken(variant.title);
    let candidate = `${baseSku}-${sizeToken}`;
    if (existingVariantSkus.has(candidate)) {
      let suffix = 2;
      while (existingVariantSkus.has(`${candidate}-${suffix}`)) {
        suffix += 1;
      }
      candidate = `${candidate}-${suffix}`;
    }
    existingVariantSkus.add(candidate);

    return {
      id: variant.id,
      size: variant.title,
      sku: candidate,
    };
  });

  const updateRes = await adminGraphql<{
    productVariantsBulkUpdate: {
      userErrors: Array<{ field: string[] | null; message: string }>;
    };
  }>(
    domain,
    token,
    `
      mutation AutoAssignVariantSkus($productId: ID!, $variants: [ProductVariantsBulkInput!]!) {
        productVariantsBulkUpdate(productId: $productId, variants: $variants) {
          userErrors { field message }
        }
      }
    `,
    {
      productId: product.id,
      variants: assignedVariants.map((variant) => ({
        id: variant.id,
        inventoryItem: { sku: variant.sku },
      })),
    },
  );

  const userErrors = updateRes.productVariantsBulkUpdate.userErrors;
  if (userErrors.length > 0) {
    throw new Error(
      `Failed updating SKUs for ${product.title}: ${JSON.stringify(userErrors)}`,
    );
  }

  return {
    status: "updated",
    productId: product.id,
    productTitle: product.title,
    baseSku,
    assignedVariants,
  };
}

interface ShopifyAdminInventoryVariantNode {
  id: string;
  inventoryQuantity: number | null;
  inventoryPolicy: "DENY" | "CONTINUE" | string | null;
  inventoryItem?: {
    tracked: boolean | null;
  } | null;
}

function extractNumericVariantId(gid: string): string {
  const parts = gid.split("/");
  return parts[parts.length - 1] || gid;
}

function resolveAvailableStock(
  variant: ShopifyAdminInventoryVariantNode,
): number | undefined {
  const tracked = variant.inventoryItem?.tracked !== false;
  if (!tracked || variant.inventoryPolicy === "CONTINUE") {
    return undefined;
  }
  if (typeof variant.inventoryQuantity !== "number") {
    return undefined;
  }
  return Math.max(0, variant.inventoryQuantity);
}

/**
 * Fetches variant-level available stock across the Shopify catalog via Admin API.
 * Returns a map of numeric variantId -> max purchasable stock (omitted when untracked/unlimited).
 */
export async function fetchAdminVariantInventoryMap(): Promise<Map<string, number>> {
  const stockMap = new Map<string, number>();
  const { domain, token } = await getAdminAccessToken();

  type InventoryPageResponse = {
    products: {
      pageInfo: { hasNextPage: boolean; endCursor: string | null };
      nodes: Array<{
        variants: {
          nodes: ShopifyAdminInventoryVariantNode[];
        };
      }>;
    };
  };

  let cursor: string | null = null;
  let pageCount = 0;

  while (pageCount < 10) {
    pageCount += 1;
    const data: InventoryPageResponse =
      await adminGraphql<InventoryPageResponse>(
        domain,
        token,
        `
          query ListVariantInventory($cursor: String) {
            products(first: 100, after: $cursor) {
              pageInfo { hasNextPage endCursor }
              nodes {
                variants(first: 50) {
                  nodes {
                    id
                    inventoryQuantity
                    inventoryPolicy
                    inventoryItem {
                      tracked
                    }
                  }
                }
              }
            }
          }
        `,
        { cursor },
      );

    for (const product of data.products.nodes) {
      for (const variant of product.variants.nodes) {
        const available = resolveAvailableStock(variant);
        if (available !== undefined) {
          stockMap.set(extractNumericVariantId(variant.id), available);
        }
      }
    }

    if (!data.products.pageInfo.hasNextPage) break;
    cursor = data.products.pageInfo.endCursor;
  }

  return stockMap;
}

/**
 * Fetches live variant inventory for a specific set of numeric variant IDs.
 */
export async function fetchVariantStockByNumericIds(
  variantNumericIds: string[],
): Promise<Record<string, number>> {
  const uniqueIds = Array.from(
    new Set(variantNumericIds.map((id) => id.trim()).filter(Boolean)),
  ).slice(0, 50);

  if (uniqueIds.length === 0) return {};

  const { domain, token } = await getAdminAccessToken();
  const gids = uniqueIds.map((id) =>
    id.startsWith("gid://") ? id : `gid://shopify/ProductVariant/${id}`,
  );

  const data = await adminGraphql<{
    nodes: Array<ShopifyAdminInventoryVariantNode | null>;
  }>(
    domain,
    token,
    `
      query CheckVariantStock($ids: [ID!]!) {
        nodes(ids: $ids) {
          ... on ProductVariant {
            id
            inventoryQuantity
            inventoryPolicy
            inventoryItem {
              tracked
            }
          }
        }
      }
    `,
    { ids: gids },
  );

  const result: Record<string, number> = {};
  for (const node of data.nodes) {
    if (!node?.id) continue;
    const available = resolveAvailableStock(node);
    if (available !== undefined) {
      result[extractNumericVariantId(node.id)] = available;
    }
  }

  return result;
}
