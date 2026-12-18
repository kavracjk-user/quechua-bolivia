import type { ColorVariant, Product, ProductView } from "@/features/catalog/types/product";

/** Lo que entregan la API (slim o detalle) y el modo demostración, normalizado. */
export interface SourceColor { name: string; hex: string | null; front: string | null; back: string | null; left?: string | null; right?: string | null; spec?: string | null; sizes?: string[] }
export interface SourceProduct {
  id: string; slug: string; name: string; category: string | null; gender: NonNullable<Product["gender"]>;
  price: number | null; priceOriginal: number | null; featured: boolean; description?: string; colors: SourceColor[];
}
export interface StoreSettings {
  whatsapp: string | null;
  yape: { qrUrl: string | null; holder: string | null; validUntil: string | null };
}
export interface StoreData {
  products: Product[];
  categories: { id: string; name: string }[];
  settings: StoreSettings;
  /** Ids con datos completos (descripción y tallas). En la API real el detalle se pide al abrir el producto. */
  detailed: boolean;
}
export type ImageUrl = (token: string, size: "thumb" | "medium" | "large") => string;

export const defaultImageUrl: ImageUrl = (token, size) => `/img/${token}-${size}.webp`;
export const NO_CATEGORY = "otros";

interface RemoteCatalog {
  settings: { whatsapp: string | null; yape: { qr: string | null; holder: string | null; validUntil: string | null } };
  categories: { id: string; name: string }[];
  products: (Omit<SourceProduct, "colors" | "description"> & { colors: { n: string; h: string | null; f: string | null; b: string | null; l?: string; r?: string }[] })[];
}

const VIEW_LABELS: Record<ProductView["key"], string> = { front: "Frente", left: "Lateral izquierdo", back: "Espalda", right: "Lateral derecho" };

/** Fotos del color en orden de giro: frente, lateral izquierdo, espalda, lateral derecho. Solo las que existen. */
export function buildViews(color: SourceColor, imageUrl: ImageUrl = defaultImageUrl): ProductView[] {
  const tokens: [ProductView["key"], string | null | undefined][] = [["front", color.front], ["left", color.left], ["back", color.back], ["right", color.right]];
  return tokens
    .filter((entry): entry is [ProductView["key"], string] => Boolean(entry[1]))
    .map(([key, token]) => ({ key, label: VIEW_LABELS[key], thumb: imageUrl(token, "thumb"), src: imageUrl(token, "medium"), large: imageUrl(token, "large") }));
}

/** Convierte un producto de la API/panel en el Product que ya usa el catálogo y el visor. Sin foto delantera no se muestra. */
export function toStoreProduct(source: SourceProduct, imageUrl: ImageUrl = defaultImageUrl): Product | null {
  const withFront = source.colors.map((color, index) => ({ color, index })).filter(({ color }) => color.front);
  if (withFront.length === 0) return null;

  const allSizes: string[] = [];
  for (const { color } of withFront) for (const size of color.sizes ?? []) if (!allSizes.includes(size)) allSizes.push(size);

  const variants: ColorVariant[] = withFront.map(({ color, index }) => ({
    id: `${source.id}-c${index}`,
    name: color.name,
    hex: color.hex ?? "#9a9a9a",
    sku: source.id,
    imageFront: imageUrl(color.front!, "medium"),
    imageBack: color.back ? imageUrl(color.back, "medium") : null,
    views: buildViews(color, imageUrl),
    specImage: color.spec ? imageUrl(color.spec, "medium") : null,
    specImageLarge: color.spec ? imageUrl(color.spec, "large") : null,
    unavailableSizes: color.sizes && color.sizes.length > 0 ? allSizes.filter((size) => !color.sizes!.includes(size)) : undefined,
  }));
  const first = withFront[0].color;
  const front = imageUrl(first.front!, "medium");
  return {
    id: source.id,
    slug: source.slug,
    name: source.name,
    brand: null,
    categoryId: source.category ?? NO_CATEGORY,
    description: source.description ?? "",
    price: source.price,
    priceOriginal: source.priceOriginal,
    gender: source.gender,
    images: [front],
    imageFront: front,
    imageBack: first.back ? imageUrl(first.back, "medium") : null,
    showcaseImage: front,
    thumbnail: imageUrl(first.front!, "thumb"),
    sizes: allSizes,
    colors: [],
    colorVariants: variants,
    featured: source.featured,
    active: true,
  };
}

export function toStoreData(
  parts: { products: SourceProduct[]; categories: { id: string; name: string }[]; settings: StoreSettings; detailed: boolean },
  imageUrl: ImageUrl = defaultImageUrl,
): StoreData {
  const products = parts.products.map((p) => toStoreProduct(p, imageUrl)).filter((p): p is Product => p !== null);
  return { products, categories: parts.categories, settings: parts.settings, detailed: parts.detailed };
}

function remoteToSource(catalog: RemoteCatalog): SourceProduct[] {
  return catalog.products.map((p) => ({ ...p, colors: p.colors.map((c) => ({ name: c.n, hex: c.h, front: c.f, back: c.b, left: c.l ?? null, right: c.r ?? null })) }));
}

/** Catálogo publicado (API en Cloudflare). Devuelve null si no responde, para usar los productos de ejemplo. */
export async function fetchLiveStore(fetcher: typeof fetch = fetch): Promise<StoreData | null> {
  try {
    const res = await fetcher("/api/catalog");
    if (!res.ok) return null;
    const catalog = (await res.json()) as RemoteCatalog;
    return toStoreData({
      products: remoteToSource(catalog),
      categories: catalog.categories,
      settings: { whatsapp: catalog.settings.whatsapp, yape: { qrUrl: catalog.settings.yape.qr, holder: catalog.settings.yape.holder, validUntil: catalog.settings.yape.validUntil } },
      detailed: false,
    });
  } catch {
    return null;
  }
}

/** Detalle de un producto (descripción, tallas por color y ficha). */
export async function fetchLiveDetail(key: string, fetcher: typeof fetch = fetch): Promise<Product | null> {
  try {
    const res = await fetcher(`/api/products/${encodeURIComponent(key)}`);
    if (!res.ok) return null;
    const detail = (await res.json()) as SourceProduct & { colors: SourceColor[] };
    return toStoreProduct(detail);
  } catch {
    return null;
  }
}

/** Modo demostración: lee lo que se cargó en el panel de este mismo navegador. Sin datos devuelve null. */
export async function loadDemoStore(): Promise<StoreData | null> {
  try {
    if (!localStorage.getItem("qb-admin-demo-v1")) return null;
    const { createDemoApi } = await import("@/features/admin/api/demo");
    const api = createDemoApi();
    const [list, categories, settings] = await Promise.all([api.listProducts({ status: "active", pageSize: 100 }), api.listCategories(), api.getSettings()]);
    if (list.total === 0) return null;
    const items = [...list.items];
    for (let page = 2; items.length < list.total; page++) items.push(...(await api.listProducts({ status: "active", pageSize: 100, page })).items);
    return toStoreData(
      {
        products: items.map((p) => ({ ...p, description: p.description ?? "" })),
        categories,
        settings: { whatsapp: settings.whatsapp, yape: { qrUrl: api.qrUrl(settings.yape.qr), holder: settings.yape.holder, validUntil: settings.yape.validUntil } },
        detailed: true,
      },
      (token, size) => api.imageUrl(token, size),
    );
  } catch {
    return null;
  }
}

export interface GeneratedCatalogVariant {
  page: number;
  sku: string;
  colorName: string;
  colorHex: string | null;
  sizes: string[];
  imageFront: string | null;
  plannedPath: string;
  imageStatus: "generated" | "pending";
}

export interface GeneratedCatalogProduct {
  id: string;
  slug: string;
  name: string;
  brand: string | null;
  categoryId: string;
  categoryName: string;
  gender: NonNullable<Product["gender"]>;
  price: number | null;
  priceOriginal: number | null;
  description: string;
  specs: string;
  sizes: string[];
  variants: GeneratedCatalogVariant[];
}

export interface GeneratedCatalogFile {
  totalPages: number;
  uniqueModels: number;
  generatedImages: number;
  readyModels: number;
  pendingImages: number;
  categories: { id: string; name: string; totalItems: number; uniqueModels: number; generatedImages: number }[];
  products: GeneratedCatalogProduct[];
}

/** Carga directa del catálogo recreado con IA desde public/catalogo/catalog.json (?catalogo=ia). */
export async function loadGeneratedCatalogStore(fetcher: typeof fetch = fetch): Promise<StoreData | null> {
  try {
    const res = await fetcher("/catalogo/catalog.json");
    if (!res.ok) return null;
    const catalog = (await res.json()) as GeneratedCatalogFile;
    const products: Product[] = [];
    for (const item of catalog.products) {
      const ready = item.variants.filter((v) => v.imageStatus === "generated" && v.imageFront);
      if (ready.length === 0) continue;
      const storeProduct = toStoreProduct(
        {
          id: item.id,
          slug: item.slug,
          name: item.name,
          category: item.categoryId,
          gender: item.gender,
          price: item.price,
          priceOriginal: item.priceOriginal,
          featured: true,
          description: item.description,
          colors: ready.map((v) => ({
            name: v.colorName,
            hex: v.colorHex,
            front: v.imageFront,
            back: null,
            sizes: v.sizes,
          })),
        },
        (token) => token,
      );
      if (storeProduct) {
        products.push({ ...storeProduct, brand: item.brand });
      }
    }
    if (products.length === 0) return null;
    return {
      products,
      categories: catalog.categories.map((c) => ({ id: c.id, name: c.name })),
      settings: { whatsapp: null, yape: { qrUrl: null, holder: null, validUntil: null } },
      detailed: true,
    };
  } catch {
    return null;
  }
}

export function loadStore(): Promise<StoreData | null> {
  if (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("catalogo") === "ia") {
    return loadGeneratedCatalogStore();
  }
  return process.env.NEXT_PUBLIC_ADMIN_MODE === "live" ? fetchLiveStore() : loadDemoStore();
}
