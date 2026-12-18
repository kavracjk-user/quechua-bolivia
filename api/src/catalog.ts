import type { Env, Gender } from "./types.ts";

/** Detalle completo de un color (panel y vista de producto). */
export interface ColorDetail {
  id: number; name: string; hex: string | null; sizes: string[];
  front: string | null; back: string | null; left: string | null; right: string | null; spec: string | null; blur: string | null;
}
/** Versión mínima para la cuadrícula: n=nombre, h=hex, f=frente, b=espalda (tokens de /img/). */
export interface CatalogColor { n: string; h: string | null; f: string | null; b: string | null; l?: string; r?: string }
export interface CatalogProduct {
  id: string; slug: string; name: string; category: string | null; gender: Gender;
  price: number | null; priceOriginal: number | null; featured: boolean; colors: CatalogColor[];
}
export interface PublicSettings {
  whatsapp: string | null; email: string | null;
  yape: { qr: string | null; holder: string | null; validUntil: string | null };
}
export interface Catalog {
  version: string; generatedAt: string; settings: PublicSettings;
  categories: { id: string; name: string }[]; products: CatalogProduct[];
}

interface ProductRow {
  id: string; slug: string; name: string; description: string; category_id: string | null; gender: Gender;
  price: number | null; price_original: number | null; active: number; featured: number;
}
interface ColorRow {
  id: number; product_id: string; name: string; hex: string | null; sizes: string;
  front: string | null; back: string | null; side_left: string | null; side_right: string | null; spec: string | null; blur: string | null;
}

export const CATALOG_KEY = "catalog/catalog.json";

export function toCatalogColor(c: ColorRow): CatalogColor {
  const out: CatalogColor = { n: c.name, h: c.hex, f: c.front, b: c.back };
  if (c.side_left) out.l = c.side_left;
  if (c.side_right) out.r = c.side_right;
  return out;
}
export function toColor(c: ColorRow): ColorDetail {
  return { id: c.id, name: c.name, hex: c.hex, sizes: c.sizes ? c.sizes.split(",") : [], front: c.front, back: c.back, left: c.side_left, right: c.side_right, spec: c.spec, blur: c.blur };
}
export function toProduct(p: ProductRow, colors: ColorRow[]): CatalogProduct {
  return {
    id: p.id, slug: p.slug, name: p.name, category: p.category_id, gender: p.gender,
    price: p.price, priceOriginal: p.price_original, featured: p.featured === 1, colors: colors.map(toCatalogColor),
  };
}

export async function loadSettings(env: Env): Promise<Record<string, string>> {
  const rows = (await env.DB.prepare("SELECT key, value FROM settings").all<{ key: string; value: string }>()).results;
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}

export function publicSettings(s: Record<string, string>): PublicSettings {
  return {
    whatsapp: s.whatsapp ?? null,
    email: s.email ?? null,
    yape: { qr: s.yape_qr ?? null, holder: s.yape_holder ?? null, validUntil: s.yape_valid_until ?? null },
  };
}

/** 4 consultas en total, sin importar cuántos productos haya. */
export async function buildCatalog(env: Env): Promise<Catalog> {
  const [cats, prods, cols, settings] = await Promise.all([
    env.DB.prepare("SELECT id, name FROM categories ORDER BY sort_order, name").all<{ id: string; name: string }>(),
    env.DB.prepare("SELECT * FROM products WHERE active = 1 ORDER BY featured DESC, id").all<ProductRow>(),
    env.DB.prepare(
      "SELECT c.* FROM product_colors c JOIN products p ON p.id = c.product_id WHERE p.active = 1 ORDER BY c.product_id, c.sort_order, c.id",
    ).all<ColorRow>(),
    loadSettings(env),
  ]);
  const byProduct = new Map<string, ColorRow[]>();
  for (const c of cols.results) {
    const list = byProduct.get(c.product_id);
    if (list) list.push(c); else byProduct.set(c.product_id, [c]);
  }
  const now = new Date();
  return {
    version: String(now.getTime()),
    generatedAt: now.toISOString(),
    settings: publicSettings(settings),
    categories: cats.results,
    products: prods.results.map((p) => toProduct(p, byProduct.get(p.id) ?? [])),
  };
}

export async function publishCatalog(env: Env): Promise<Catalog> {
  const catalog = await buildCatalog(env);
  await env.IMAGES.put(CATALOG_KEY, JSON.stringify(catalog), {
    httpMetadata: { contentType: "application/json; charset=utf-8", cacheControl: "public, max-age=60, stale-while-revalidate=600" },
  });
  return catalog;
}

export async function loadProduct(env: Env, key: string, includeInactive: boolean) {
  const p = await env.DB.prepare(`SELECT * FROM products WHERE (id = ? OR slug = ?)${includeInactive ? "" : " AND active = 1"}`)
    .bind(key.toUpperCase(), key).first<ProductRow>();
  if (!p) return null;
  const colors = (await env.DB.prepare("SELECT * FROM product_colors WHERE product_id = ? ORDER BY sort_order, id").bind(p.id).all<ColorRow>()).results;
  return { ...toProduct(p, []), colors: colors.map(toColor), description: p.description, active: p.active === 1 };
}
