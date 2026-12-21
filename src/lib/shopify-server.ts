import { cache } from "react";
import {
  CategoryTab,
  HeroSlide,
  InstagramPost,
  Product,
  ProductCategory,
  StorefrontMedia,
} from "@/types";
import {
  heroSlides as fallbackHeroSlides,
  lookbookImage as fallbackLookbookImage,
  products as fallbackProducts,
} from "@/data/products";
import { fetchAdminVariantInventoryMap } from "@/lib/shopify-admin";

const SHOPIFY_STORE_DOMAIN =
  process.env.NEXT_PUBLIC_SHOPIFY_STORE_DOMAIN || "1tbkg0-f9.myshopify.com";

const SHOPIFY_STOREFRONT_ACCESS_TOKEN =
  process.env.NEXT_PUBLIC_SHOPIFY_STOREFRONT_ACCESS_TOKEN || "a417a4bd0473a6526f9181b748c33500";

// When "true", only products published in Shopify are shown (fallback local catalog is omitted).
const SHOPIFY_ONLY_CATALOG =
  process.env.NEXT_PUBLIC_SHOPIFY_ONLY === "true";

export const SHOPIFY_PRODUCTS_CACHE_TAG = "shopify-products";
export const SHOPIFY_MEDIA_CACHE_TAG = "shopify-media";

const VALID_CATEGORIES = new Set<ProductCategory>([
  "new-arrivals",
  "bestsellers",
  "limited-edition",
  "cotton-kurta-sets",
  "co-ord-sets",
  "anarkalis",
  "festive-sets",
  "short-kurtis",
  "sharara-sets",
]);

const KNOWN_BADGES = [
  "New",
  "Bestseller",
  "Limited",
  "Exclusive",
  "Festive",
  "Trending",
  "Popular",
  "Handcrafted",
  "Handpainted",
  "Essential",
  "Luxury",
  "Artisan",
];

// Base prices in src/data/products.ts are stored in INR (EXCHANGE_RATES.INR = 1)
const CURRENCY_TO_INR: Record<string, number> = {
  INR: 1,
  USD: 83.5,
  EUR: 83.5 / 0.92,
  GBP: 83.5 / 0.79,
};

interface ShopifyVariantNode {
  id: string;
  title: string;
  sku: string | null;
  availableForSale: boolean;
  price: {
    amount: string;
    currencyCode: string;
  };
  selectedOptions: Array<{
    name: string;
    value: string;
  }>;
}

interface ShopifyProductNode {
  id: string;
  handle: string;
  title: string;
  description: string;
  descriptionHtml?: string;
  tags: string[];
  availableForSale: boolean;
  priceRange: {
    minVariantPrice: {
      amount: string;
      currencyCode: string;
    };
  };
  images: {
    edges: Array<{
      node: {
        url: string;
        altText: string | null;
      };
    }>;
  };
  collections: {
    edges: Array<{
      node: {
        handle: string;
        title: string;
      };
    }>;
  };
  variants: {
    edges: Array<{
      node: ShopifyVariantNode;
    }>;
  };
}

function extractNumericId(gid: string): string {
  const parts = gid.split("/");
  return parts[parts.length - 1] || gid;
}

function normalizeSlug(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function extractSkuPrefix(sku: string | null | undefined): string | null {
  if (!sku) return null;
  const match = sku.toUpperCase().match(/^(LX-[A-Z]+-\d+)/);
  return match ? match[1] : sku.toUpperCase();
}

function toBaseAmount(amountStr: string, currencyCode: string): number {
  const numeric = Number.parseFloat(amountStr);
  if (!Number.isFinite(numeric)) return 0;
  const multiplier = CURRENCY_TO_INR[currencyCode.toUpperCase()] ?? 1;
  return Math.round(numeric * multiplier);
}

const IGNORED_COLLECTION_HANDLES = new Set(["frontpage", "home-page"]);

function extractCategories(node: ShopifyProductNode, localMatch?: Product): ProductCategory[] {
  const matched = new Set<ProductCategory>();

  for (const tag of node.tags) {
    const slug = normalizeSlug(tag);
    if (VALID_CATEGORIES.has(slug)) {
      matched.add(slug);
    }
  }

  for (const edge of node.collections.edges) {
    const slug = normalizeSlug(edge.node.handle || edge.node.title);
    if (slug && !IGNORED_COLLECTION_HANDLES.has(slug)) {
      matched.add(slug);
    }
  }

  if (matched.size > 0) {
    return Array.from(matched);
  }

  if (localMatch?.category?.length) {
    return localMatch.category;
  }

  return ["new-arrivals"];
}

function extractBadge(tags: string[], localMatch?: Product): string | undefined {
  for (const tag of tags) {
    const lower = tag.trim().toLowerCase();
    if (lower.startsWith("badge:")) {
      const value = tag.slice(tag.indexOf(":") + 1).trim();
      if (value) return value;
    }
  }

  for (const tag of tags) {
    const found = KNOWN_BADGES.find((b) => b.toLowerCase() === tag.trim().toLowerCase());
    if (found) return found;
  }

  return localMatch?.badge;
}

function extractVariantSize(variant: ShopifyVariantNode): string {
  const sizeOption = variant.selectedOptions.find(
    (opt) => opt.name.trim().toLowerCase() === "size",
  );
  if (sizeOption?.value) {
    return sizeOption.value.trim();
  }

  const firstOption = variant.selectedOptions[0];
  if (firstOption?.value && firstOption.value !== "Default Title") {
    return firstOption.value.trim();
  }

  if (variant.title && variant.title !== "Default Title") {
    return variant.title.trim();
  }

  return "Free Size";
}

function findLocalMatch(node: ShopifyProductNode): Product | undefined {
  const handleSlug = normalizeSlug(node.handle);
  const titleSlug = normalizeSlug(node.title);
  const variantSkus = node.variants.edges
    .map((e) => extractSkuPrefix(e.node.sku))
    .filter((s): s is string => Boolean(s));

  return fallbackProducts.find((local) => {
    if (local.id === node.handle || normalizeSlug(local.id) === handleSlug) {
      return true;
    }
    if (normalizeSlug(local.name) === titleSlug) {
      return true;
    }
    if (local.sku) {
      const localSkuUpper = local.sku.toUpperCase();
      if (variantSkus.some((sku) => sku === localSkuUpper || sku.startsWith(`${localSkuUpper}-`))) {
        return true;
      }
    }
    return false;
  });
}

function mapShopifyProduct(
  node: ShopifyProductNode,
  adminInventoryMap: Map<string, number> = new Map(),
): Product {
  const localMatch = findLocalMatch(node);
  const variants = node.variants.edges.map((e) => e.node);

  const sizes: string[] = [];
  const shopifyVariantMap: Record<string, string> = {};
  const sizeAvailability: Record<string, boolean> = {};
  const sizeInventory: Record<string, number> = {};
  const sizePrices: Record<string, number> = {};

  for (const variant of variants) {
    const size = extractVariantSize(variant);
    const variantNumericId = extractNumericId(variant.id);
    const variantPrice = toBaseAmount(variant.price.amount, variant.price.currencyCode);
    const trackedStock = adminInventoryMap.get(variantNumericId);

    if (!sizes.includes(size)) {
      sizes.push(size);
    }
    shopifyVariantMap[size] = variantNumericId;
    if (trackedStock !== undefined) {
      sizeInventory[size] = trackedStock;
    }
    sizeAvailability[size] = Boolean(
      variant.availableForSale && (trackedStock === undefined || trackedStock > 0),
    );
    if (variantPrice > 0) {
      sizePrices[size] = variantPrice;
    }
  }

  const imagesFromShopify = node.images.edges.map((e) => e.node.url).filter(Boolean);
  const images =
    imagesFromShopify.length > 0
      ? imagesFromShopify
      : localMatch?.images?.length
        ? localMatch.images
        : ["/laxya-logo-transparent.png"];

  const minVariant = node.priceRange.minVariantPrice || variants[0]?.price;
  const priceUSD = toBaseAmount(minVariant.amount, minVariant.currencyCode);
  const primarySku = extractSkuPrefix(variants[0]?.sku) || localMatch?.sku;

  const hasAvailableVariant =
    variants.length > 0
      ? variants.some((v) => {
          const trackedStock = adminInventoryMap.get(extractNumericId(v.id));
          return v.availableForSale && (trackedStock === undefined || trackedStock > 0);
        })
      : node.availableForSale;

  return {
    id: localMatch?.id || node.handle,
    handle: node.handle,
    sku: primarySku,
    name: node.title,
    description: node.description || localMatch?.description || "",
    descriptionHtml: node.descriptionHtml || undefined,
    priceUSD: priceUSD > 0 ? priceUSD : localMatch?.priceUSD || 0,
    category: extractCategories(node, localMatch),
    badge: extractBadge(node.tags, localMatch),
    images,
    sizes: sizes.length > 0 ? sizes : localMatch?.sizes || ["Free Size"],
    inStock: Boolean(node.availableForSale && hasAvailableVariant),
    shopifyVariantMap,
    sizeAvailability,
    ...(Object.keys(sizeInventory).length > 0 ? { sizeInventory } : {}),
    sizePrices,
  };
}

const PRODUCTS_QUERY = `
  query getProducts($first: Int!, $after: String) {
    products(first: $first, after: $after) {
      pageInfo {
        hasNextPage
        endCursor
      }
      edges {
        node {
          id
          handle
          title
          description
          descriptionHtml
          tags
          availableForSale
          priceRange {
            minVariantPrice {
              amount
              currencyCode
            }
          }
          images(first: 10) {
            edges {
              node {
                url(transform: { maxWidth: 1400, preferredContentType: WEBP })
                altText
              }
            }
          }
          collections(first: 10) {
            edges {
              node {
                handle
                title
              }
            }
          }
          variants(first: 25) {
            edges {
              node {
                id
                title
                sku
                availableForSale
                price {
                  amount
                  currencyCode
                }
                selectedOptions {
                  name
                  value
                }
              }
            }
          }
        }
      }
    }
    instagramPosts: metaobjects(type: "instagram_post", first: 10) {
      edges {
        node {
          id
          handle
          fields {
            key
            value
            reference {
              ... on MediaImage {
                image {
                  url(transform: { maxWidth: 900, preferredContentType: WEBP })
                }
              }
            }
          }
        }
      }
    }
  }
`;

interface ShopifyProductsQueryResponse {
  errors?: Array<{ message?: string }>;
  data?: {
    products?: {
      pageInfo?: {
        hasNextPage?: boolean;
        endCursor?: string | null;
      };
      edges?: Array<{ node: ShopifyProductNode }>;
    };
  };
}

/**
 * Fetches all active products and live variant availability from Shopify Storefront API.
 */
export async function fetchShopifyProducts(): Promise<Product[]> {
  const allProducts: Product[] = [];
  let hasNextPage = true;
  let after: string | null = null;
  let pageCount = 0;

  const cacheOptions: RequestInit =
    process.env.NODE_ENV === "development"
      ? { cache: "no-store" }
      : {
          next: {
            revalidate: 60,
            tags: [SHOPIFY_PRODUCTS_CACHE_TAG],
          },
        };

  const adminInventoryPromise = fetchAdminVariantInventoryMap().catch(
    () => new Map<string, number>(),
  );

  while (hasNextPage && pageCount < 10) {
    pageCount += 1;
    const response: Response = await fetch(
      `https://${SHOPIFY_STORE_DOMAIN}/api/2024-01/graphql.json`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Shopify-Storefront-Access-Token": SHOPIFY_STOREFRONT_ACCESS_TOKEN,
        },
        body: JSON.stringify({
          query: PRODUCTS_QUERY,
          variables: { first: 50, after },
        }),
        signal: AbortSignal.timeout(6000),
        ...cacheOptions,
      },
    );

    if (!response.ok) {
      throw new Error(`Shopify Storefront API responded with ${response.status}`);
    }

    const json = (await response.json()) as ShopifyProductsQueryResponse;
    if (json.errors?.length) {
      throw new Error(json.errors[0]?.message || "Shopify GraphQL error");
    }

    const adminInventoryMap = await adminInventoryPromise;
    const connection = json.data?.products;
    const edges = connection?.edges || [];
    for (const edge of edges) {
      allProducts.push(mapShopifyProduct(edge.node, adminInventoryMap));
    }

    hasNextPage = Boolean(connection?.pageInfo?.hasNextPage);
    after = connection?.pageInfo?.endCursor ?? null;
  }

  return allProducts;
}

/**
 * Returns the synced catalog (Shopify live data merged with local fallback for un-imported items).
 * Memoized per server request with React.cache.
 */
export const getSyncedProducts = cache(async (): Promise<Product[]> => {
  try {
    const shopifyProducts = await fetchShopifyProducts();

    if (SHOPIFY_ONLY_CATALOG) {
      return shopifyProducts;
    }

    if (shopifyProducts.length === 0) {
      return fallbackProducts;
    }

    const shopifyById = new Map(shopifyProducts.map((p) => [p.id, p]));
    const syncedLocalIds = new Set<string>();

    // Preserve existing storefront ordering while replacing matched entries with live Shopify data
    const merged = fallbackProducts.map((local) => {
      const live = shopifyById.get(local.id);
      if (live) {
        syncedLocalIds.add(local.id);
        return live;
      }
      return local;
    });

    // Prepend brand-new Shopify products that aren't in fallbackProducts yet
    const brandNewFromShopify = shopifyProducts.filter((p) => !syncedLocalIds.has(p.id));
    return [...brandNewFromShopify, ...merged];
  } catch (error) {
    console.warn("Falling back to local product catalog:", error);
    return fallbackProducts;
  }
});

const STOREFRONT_MEDIA_QUERY = `
  query getStorefrontMedia {
    shop {
      brand {
        logo {
          image {
            url(transform: { maxWidth: 600 })
          }
        }
      }
    }
    collections(first: 50) {
      edges {
        node {
          handle
          title
          image {
            url(transform: { maxWidth: 1200, preferredContentType: WEBP })
          }
        }
      }
    }
    metaobjects(type: "storefront_media", first: 1) {
      edges {
        node {
          handle
          fields {
            key
            type
            value
            reference {
              ... on MediaImage {
                image {
                  url(transform: { maxWidth: 2000, preferredContentType: WEBP })
                }
              }
            }
            references(first: 10) {
              edges {
                node {
                  ... on MediaImage {
                    image {
                      url(transform: { maxWidth: 2000, preferredContentType: WEBP })
                    }
                  }
                }
              }
            }
          }
        }
      }
    }
    instagramPosts: metaobjects(type: "instagram_post", first: 10) {
      edges {
        node {
          id
          handle
          fields {
            key
            value
            reference {
              ... on MediaImage {
                image {
                  url(transform: { maxWidth: 900, preferredContentType: WEBP })
                }
              }
            }
          }
        }
      }
    }
  }
`;

interface StorefrontMediaResponse {
  errors?: Array<{ message?: string }>;
  data?: {
    shop?: {
      brand?: {
        logo?: { image?: { url?: string } | null } | null;
      } | null;
    } | null;
    collections?: {
      edges?: Array<{
        node?: {
          handle?: string;
          title?: string;
          image?: { url?: string } | null;
        };
      }>;
    };
    metaobjects?: {
      edges?: Array<{
        node?: {
          handle?: string;
          fields?: Array<{
            key: string;
            reference?: { image?: { url?: string } | null } | null;
            references?: {
              edges?: Array<{
                node?: { image?: { url?: string } | null } | null;
              }>;
            } | null;
          }>;
        };
      }>;
    };
    instagramPosts?: {
      edges?: Array<{
        node?: {
          id?: string;
          handle?: string;
          fields?: Array<{
            key: string;
            value?: string | null;
            reference?: { image?: { url?: string } | null } | null;
          }>;
        };
      }>;
    };
  };
}

const INSTAGRAM_PROFILE_URL = "https://www.instagram.com/laxya.jaipur";

const DEFAULT_STOREFRONT_MEDIA: StorefrontMedia = {
  logoUrl: "/laxya-logo-transparent.png",
  heroSlides: fallbackHeroSlides,
  lookbookImageUrl: fallbackLookbookImage,
  categoryImages: {},
  collections: [],
  instagramPosts: [],
};

interface BeholdPost {
  id?: string;
  permalink?: string;
  timestamp?: string;
  mediaType?: string;
  mediaUrl?: string | null;
  thumbnailUrl?: string | null;
  caption?: string;
  isReel?: boolean;
  sizes?: {
    medium?: { mediaUrl?: string };
    large?: { mediaUrl?: string };
    full?: { mediaUrl?: string };
  };
}

async function fetchExternalInstagramPosts(cacheOptions: RequestInit): Promise<InstagramPost[]> {
  const beholdUrl =
    process.env.BEHOLD_FEED_URL || process.env.NEXT_PUBLIC_BEHOLD_FEED_URL;

  if (beholdUrl) {
    try {
      const res = await fetch(beholdUrl, {
        signal: AbortSignal.timeout(5000),
        ...cacheOptions,
      });
      if (res.ok) {
        const json = (await res.json()) as { posts?: BeholdPost[] } | BeholdPost[];
        const rawPosts = Array.isArray(json) ? json : json.posts || [];
        const mapped = rawPosts
          .slice(0, 10)
          .map((post, idx): InstagramPost | null => {
            const candidateImg =
              post.sizes?.large?.mediaUrl ||
              post.sizes?.medium?.mediaUrl ||
              post.thumbnailUrl ||
              (post.mediaType !== "VIDEO" ? post.mediaUrl : null);

            if (!candidateImg) return null;
            const permalink = post.permalink || INSTAGRAM_PROFILE_URL;
            const isReel =
              Boolean(post.isReel) ||
              post.mediaType === "VIDEO" ||
              permalink.includes("/reel/");

            return {
              id: post.id || `ig-${idx}`,
              imageUrl: candidateImg,
              videoUrl: isReel && post.mediaUrl ? post.mediaUrl : undefined,
              permalink,
              caption: post.caption,
              timestamp: post.timestamp,
              isReel,
            };
          })
          .filter((p): p is InstagramPost => Boolean(p));

        if (mapped.length > 0) return mapped;
      }
    } catch (error) {
      console.warn("Behold Instagram feed fetch failed:", error);
    }
  }

  const igToken = process.env.INSTAGRAM_ACCESS_TOKEN;
  if (igToken) {
    try {
      const res = await fetch(
        `https://graph.instagram.com/me/media?fields=id,caption,media_type,media_url,thumbnail_url,permalink,timestamp&limit=10&access_token=${encodeURIComponent(igToken)}`,
        {
          signal: AbortSignal.timeout(5000),
          ...cacheOptions,
        },
      );
      if (res.ok) {
        const json = (await res.json()) as {
          data?: Array<{
            id: string;
            caption?: string;
            media_type?: string;
            media_url?: string;
            thumbnail_url?: string;
            permalink?: string;
            timestamp?: string;
          }>;
        };
        const mapped = (json.data || [])
          .map((item): InstagramPost | null => {
            const img = item.thumbnail_url || item.media_url;
            if (!img) return null;
            const permalink = item.permalink || INSTAGRAM_PROFILE_URL;
            const isReel = item.media_type === "VIDEO" || permalink.includes("/reel/");
            return {
              id: item.id,
              imageUrl: img,
              videoUrl: isReel ? item.media_url : undefined,
              permalink,
              caption: item.caption,
              timestamp: item.timestamp,
              isReel,
            };
          })
          .filter((p): p is InstagramPost => Boolean(p));

        if (mapped.length > 0) return mapped;
      }
    } catch (error) {
      console.warn("Instagram Graph API fetch failed:", error);
    }
  }

  return [];
}

/**
 * Fetches storefront logo, hero banners, lookbook image, and collection cover images
 * from Shopify (Content -> Metaobjects `storefront_media`, Brand Logo, and Collections).
 */
export const getSyncedStorefrontMedia = cache(async (): Promise<StorefrontMedia> => {
  try {
    const cacheOptions: RequestInit =
      process.env.NODE_ENV === "development"
        ? { cache: "no-store" }
        : {
            next: {
              revalidate: 60,
              tags: [SHOPIFY_PRODUCTS_CACHE_TAG, SHOPIFY_MEDIA_CACHE_TAG],
            },
          };

    const response: Response = await fetch(
      `https://${SHOPIFY_STORE_DOMAIN}/api/2024-01/graphql.json`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Shopify-Storefront-Access-Token": SHOPIFY_STOREFRONT_ACCESS_TOKEN,
        },
        body: JSON.stringify({ query: STOREFRONT_MEDIA_QUERY }),
        signal: AbortSignal.timeout(6000),
        ...cacheOptions,
      },
    );

    if (!response.ok) {
      return DEFAULT_STOREFRONT_MEDIA;
    }

    const json = (await response.json()) as StorefrontMediaResponse;
    if (json.errors?.length || !json.data) {
      return DEFAULT_STOREFRONT_MEDIA;
    }

    const metaobjectNode = json.data.metaobjects?.edges?.[0]?.node;
    const fieldsByKey = new Map(
      (metaobjectNode?.fields || []).map((f) => [f.key.toLowerCase(), f]),
    );

    const metaLogoUrl = fieldsByKey.get("logo")?.reference?.image?.url;
    const brandLogoUrl = json.data.shop?.brand?.logo?.image?.url;
    const logoUrl = metaLogoUrl || brandLogoUrl || DEFAULT_STOREFRONT_MEDIA.logoUrl;

    const bannerUrls = (fieldsByKey.get("hero_banners")?.references?.edges || [])
      .map((edge) => edge.node?.image?.url)
      .filter((url): url is string => Boolean(url));

    const heroSlides: HeroSlide[] =
      bannerUrls.length > 0
        ? bannerUrls.map((src, idx) => ({
            src,
            objectPosition: fallbackHeroSlides[idx]?.objectPosition || "object-center",
          }))
        : fallbackHeroSlides;

    const metaLookbookUrl = fieldsByKey.get("lookbook_image")?.reference?.image?.url;
    const syncedProducts = await getSyncedProducts();
    const lookbookProductImg = syncedProducts.find((p) => p.id === "midnight-coord-set")?.images?.[0];
    const lookbookImageUrl = metaLookbookUrl || lookbookProductImg || fallbackLookbookImage;

    const categoryImages: Record<string, string> = {};
    const collections: CategoryTab[] = [];
    for (const edge of json.data.collections?.edges || []) {
      const handle = edge.node?.handle;
      const title = edge.node?.title;
      const url = edge.node?.image?.url;
      if (handle && !IGNORED_COLLECTION_HANDLES.has(normalizeSlug(handle))) {
        if (url) {
          categoryImages[handle] = url;
        }
        if (title) {
          collections.push({ value: handle, label: title });
        }
      }
    }

    const externalInstagramPosts = await fetchExternalInstagramPosts(cacheOptions);

    const shopifyInstagramPosts: InstagramPost[] = (json.data.instagramPosts?.edges || [])
      .map((edge, idx): InstagramPost | null => {
        const fields = new Map(
          (edge.node?.fields || []).map((f) => [f.key.toLowerCase(), f]),
        );
        const imageUrl =
          fields.get("image")?.reference?.image?.url ||
          fields.get("cover")?.reference?.image?.url;
        if (!imageUrl) return null;

        const permalink =
          fields.get("reel_url")?.value ||
          fields.get("url")?.value ||
          fields.get("link")?.value ||
          INSTAGRAM_PROFILE_URL;
        const caption = fields.get("caption")?.value || undefined;
        return {
          id: edge.node?.id || `shopify-ig-${idx}`,
          imageUrl,
          permalink,
          caption,
          isReel: permalink.includes("/reel/"),
        };
      })
      .filter((p): p is InstagramPost => Boolean(p));

    const fallbackInstagramPosts: InstagramPost[] = syncedProducts
      .filter((p) => p.images?.length > 0)
      .slice(0, 10)
      .map((p) => ({
        id: `catalog-ig-${p.id}`,
        imageUrl: p.images[0],
        permalink: INSTAGRAM_PROFILE_URL,
        caption: p.description ? `${p.name}\n\n${p.description}` : p.name,
        isReel: false,
        productId: p.id,
      }));

    const instagramPosts =
      externalInstagramPosts.length > 0
        ? externalInstagramPosts
        : shopifyInstagramPosts.length > 0
          ? shopifyInstagramPosts
          : fallbackInstagramPosts;

    return {
      logoUrl,
      heroSlides,
      lookbookImageUrl,
      categoryImages,
      collections,
      instagramPosts,
    };
  } catch (error) {
    console.warn("Falling back to local storefront media:", error);
    return DEFAULT_STOREFRONT_MEDIA;
  }
});
