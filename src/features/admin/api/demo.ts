import { categories as siteCategories } from "@/data/categories";
import { matchesCatalogSearch } from "@/features/catalog/lib/search";
import { ApiError, type AdminApi, type AdminColor, type AdminProduct, type Category, type Gender, type ListItem, type Settings, type Size, type Slot } from "../types";

// MODO DEMOSTRACIÓN: guarda todo en este navegador (localStorage + IndexedDB). No hay servidor ni seguridad real.
// Sirve para probar y mostrar el panel antes de conectar la API de Cloudflare.
export const DEMO_PASSWORD = "demo1234";
const STATE_KEY = "qb-admin-demo-v1";
const SESSION_KEY = "qb-admin-demo-session";

interface DemoProduct extends AdminProduct { updatedAt: number }
interface DemoState { products: Record<string, DemoProduct>; categories: Category[]; settings: Settings; nextColorId: number }

function freshState(): DemoState {
  return {
    products: {},
    categories: siteCategories.map((c) => ({ id: c.id, name: c.name })),
    settings: { whatsapp: null, email: null, yape: { qr: null, holder: null, validUntil: null } },
    nextColorId: 1,
  };
}

function loadState(): DemoState {
  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (raw) {
      const state = { ...freshState(), ...(JSON.parse(raw) as DemoState) };
      // datos guardados antes de existir los laterales
      for (const p of Object.values(state.products)) for (const c of p.colors) { c.left ??= null; c.right ??= null; }
      return state;
    }
  } catch { /* datos corruptos: se empieza de cero */ }
  return freshState();
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("qb-admin-demo", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("img");
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
function tx<T>(db: IDBDatabase, mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const req = run(db.transaction("img", mode).objectStore("img"));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

const rand = () => Math.random().toString(16).slice(2, 10);
const slugify = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "producto";
const fail = (status: number, message: string): never => { throw new ApiError(status, message); };

function checkPrices(price: number | null, original: number | null) {
  if (original != null && price == null) fail(400, "Indica el precio actual junto al precio anterior");
  if (original != null && price != null && original <= price) fail(400, "El precio anterior debe ser mayor que el actual");
}
function cleanSizes(v: string | undefined): string[] {
  return [...new Set((v ?? "").split(",").map((s) => s.trim().toUpperCase()).filter(Boolean))];
}

export function createDemoApi(): AdminApi {
  const state = loadState();
  const urls = new Map<string, string>();
  let dbPromise: Promise<IDBDatabase> | null = null;
  const db = () => (dbPromise ??= openDb());

  const ready = (async () => {
    try {
      const d = await db();
      const keys = await tx(d, "readonly", (s) => s.getAllKeys());
      for (const key of keys as string[]) {
        const blob = (await tx(d, "readonly", (s) => s.get(key))) as Blob | undefined;
        if (blob) urls.set(key, URL.createObjectURL(blob));
      }
    } catch { /* sin IndexedDB las imágenes no se conservan, el resto sí */ }
  })();

  const save = () => { try { localStorage.setItem(STATE_KEY, JSON.stringify(state)); } catch { /* cuota llena */ } };
  const touch = (p: DemoProduct) => { p.updatedAt = Date.now(); save(); };
  const product = (id: string) => state.products[id.toUpperCase()] ?? fail(404, "Producto no encontrado");
  const findColor = (id: number) => {
    for (const p of Object.values(state.products)) {
      const color = p.colors.find((c) => c.id === id);
      if (color) return { p, color };
    }
    return fail(404, "Color no encontrado");
  };
  async function putBlob(key: string, blob: Blob) {
    urls.set(key, URL.createObjectURL(blob));
    try { await tx(await db(), "readwrite", (s) => s.put(blob, key)); } catch { /* sin almacenamiento persistente */ }
  }
  async function dropBlobs(keys: string[]) {
    for (const key of keys) {
      const url = urls.get(key);
      if (url) URL.revokeObjectURL(url);
      urls.delete(key);
      try { await tx(await db(), "readwrite", (s) => s.delete(key)); } catch { /* nada que borrar */ }
    }
  }
  const tokenKeys = (token: string | null, slot: Slot) => (token ? (slot === "spec" ? ["medium", "large"] : ["thumb", "medium", "large"]).map((s) => `${token}-${s}`) : []);
  const colorKeys = (c: AdminColor) => [...tokenKeys(c.front, "front"), ...tokenKeys(c.back, "back"), ...tokenKeys(c.left, "left"), ...tokenKeys(c.right, "right"), ...tokenKeys(c.spec, "spec")];
  const nextCode = () => {
    const max = Object.keys(state.products).reduce((m, id) => Math.max(m, /^QB-(\d+)$/.test(id) ? Number(id.slice(3)) : 0), 0);
    return `QB-${String(max + 1).padStart(4, "0")}`;
  };
  const view = (p: DemoProduct): AdminProduct => { const { updatedAt: _ignored, ...rest } = p; void _ignored; return structuredClone(rest); };

  return {
    mode: "demo",
    imageUrl: (token: string, size: Size) => urls.get(`${token}-${size}`) ?? "",
    qrUrl: (path) => (path ? urls.get(path.replace(/^demo:/, "")) ?? null : null),
    async me() { return sessionStorage.getItem(SESSION_KEY) === "1"; },
    async login(password) {
      if (password !== DEMO_PASSWORD) fail(401, "Contraseña incorrecta");
      sessionStorage.setItem(SESSION_KEY, "1");
    },
    async logout() { sessionStorage.removeItem(SESSION_KEY); },

    async listProducts(query) {
      await ready;
      const page = Math.max(1, query.page ?? 1);
      const pageSize = Math.min(100, query.pageSize ?? 25);
      const q = (query.q ?? "").trim();
      const catNames = new Map(state.categories.map((c) => [c.id, c.name]));
      const all = Object.values(state.products)
        .filter((p) => !q || matchesCatalogSearch({
          id: p.id,
          name: p.name,
          categoryLabel: (p.category && catNames.get(p.category)) || "",
          description: p.description,
          colorNames: p.colors.map((c) => c.name),
          sizes: p.colors.flatMap((c) => c.sizes),
        }, q))
        .filter((p) => !query.category || p.category === query.category)
        .filter((p) => (query.status === "active" ? p.active : query.status === "draft" ? !p.active : true))
        .sort((a, b) => b.updatedAt - a.updatedAt);
      const items: ListItem[] = all.slice((page - 1) * pageSize, page * pageSize).map(view);
      return { items, total: all.length, page, pageSize };
    },
    async getProduct(id) { await ready; return view(product(id)); },
    async createProduct(input) {
      await ready;
      const name = (input.name ?? "").trim();
      if (name.length < 2 || name.length > 120) fail(400, "nombre: debe tener entre 2 y 120 caracteres");
      const id = input.id ? input.id.trim().toUpperCase() : nextCode();
      if (state.products[id]) fail(409, `Ya existe el código ${id}`);
      const price = input.price ?? null;
      const original = price == null ? null : input.priceOriginal ?? null;
      checkPrices(price, original);
      let slug = slugify(name);
      if (Object.values(state.products).some((p) => p.slug === slug)) slug = `${slug}-${id.toLowerCase()}`;
      const p: DemoProduct = {
        id, slug, name, description: (input.description ?? "").trim(), category: input.categoryId ?? null, gender: (input.gender ?? "na") as Gender,
        price, priceOriginal: original, featured: !!input.featured, active: input.active !== false, colors: [], updatedAt: Date.now(),
      };
      state.products[id] = p;
      save();
      return view(p);
    },
    async updateProduct(id, input) {
      await ready;
      const p = product(id);
      const price = "price" in input ? input.price ?? null : p.price;
      let original = "priceOriginal" in input ? input.priceOriginal ?? null : p.priceOriginal;
      if (price == null) original = null;
      checkPrices(price, original);
      if (input.name !== undefined) {
        const name = input.name.trim();
        if (name.length < 2 || name.length > 120) fail(400, "nombre: debe tener entre 2 y 120 caracteres");
        p.name = name;
      }
      if (input.description !== undefined) p.description = input.description.trim();
      if ("categoryId" in input) p.category = input.categoryId || null;
      if (input.gender) p.gender = input.gender;
      if (input.active !== undefined) p.active = input.active;
      if (input.featured !== undefined) p.featured = input.featured;
      p.price = price;
      p.priceOriginal = original;
      touch(p);
      return view(p);
    },
    async deleteProduct(id) {
      await ready;
      const p = product(id);
      await dropBlobs(p.colors.flatMap(colorKeys));
      delete state.products[p.id];
      save();
    },

    async addColor(productId, input) {
      await ready;
      const p = product(productId);
      if (p.colors.length >= 12) fail(400, "Máximo 12 colores por producto");
      const name = input.name.trim();
      if (!name || name.length > 40) fail(400, "color: debe tener entre 1 y 40 caracteres");
      const color: AdminColor = { id: state.nextColorId++, name, hex: input.hex || null, sizes: cleanSizes(input.sizes), front: null, back: null, left: null, right: null, spec: null, blur: null };
      p.colors.push(color);
      touch(p);
      return structuredClone(color);
    },
    async updateColor(id, input) {
      await ready;
      const { p, color } = findColor(id);
      if (input.name !== undefined) color.name = input.name.trim() || color.name;
      if ("hex" in input) color.hex = input.hex || null;
      if (input.sizes !== undefined) color.sizes = cleanSizes(input.sizes);
      touch(p);
      return structuredClone(color);
    },
    async deleteColor(id) {
      await ready;
      const { p, color } = findColor(id);
      await dropBlobs(colorKeys(color));
      p.colors = p.colors.filter((c) => c.id !== id);
      touch(p);
    },
    async putImage(colorId, slot, files) {
      await ready;
      const { p, color } = findColor(colorId);
      const token = `${color.id}-${slot}-${rand()}`;
      if (files.thumb) await putBlob(`${token}-thumb`, files.thumb);
      await putBlob(`${token}-medium`, files.medium);
      await putBlob(`${token}-large`, files.large);
      await dropBlobs(tokenKeys(color[slot], slot));
      color[slot] = token;
      if (slot === "front") color.blur = files.blur;
      touch(p);
      return token;
    },
    async deleteImage(colorId, slot) {
      await ready;
      const { p, color } = findColor(colorId);
      await dropBlobs(tokenKeys(color[slot], slot));
      color[slot] = null;
      if (slot === "front") color.blur = null;
      touch(p);
    },

    async listCategories() { return structuredClone(state.categories); },
    async createCategory(name) {
      const clean = name.trim();
      if (clean.length < 2 || clean.length > 60) fail(400, "nombre: debe tener entre 2 y 60 caracteres");
      const id = slugify(clean);
      if (state.categories.some((c) => c.id === id)) fail(409, "La categoría ya existe");
      const cat = { id, name: clean };
      state.categories.push(cat);
      save();
      return cat;
    },
    async renameCategory(id, name) {
      const clean = name.trim();
      if (clean.length < 2 || clean.length > 60) fail(400, "nombre: debe tener entre 2 y 60 caracteres");
      const cat = state.categories.find((c) => c.id === id);
      if (!cat) return fail(404, "Categoría no encontrada");
      cat.name = clean;
      save();
    },
    async deleteCategory(id) {
      if (Object.values(state.products).some((p) => p.category === id)) fail(409, "No se puede eliminar: hay productos en esta categoría");
      state.categories = state.categories.filter((c) => c.id !== id);
      save();
    },
    async getSettings() { return structuredClone(state.settings); },
    async updateSettings(input) {
      const s = state.settings;
      if ("whatsapp" in input) {
        const raw = (input.whatsapp ?? "").replace(/[\s()+-]/g, "");
        if (raw && !/^[1-9]\d{7,14}$/.test(raw)) fail(400, "WhatsApp inválido: usa código de país, ej. 59171234567");
        s.whatsapp = raw || null;
      }
      if ("email" in input) {
        const email = (input.email ?? "").trim();
        if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail(400, "Correo inválido");
        s.email = email || null;
      }
      if ("yapeHolder" in input) s.yape.holder = (input.yapeHolder ?? "").trim() || null;
      if ("yapeValidUntil" in input) {
        const d = (input.yapeValidUntil ?? "").trim();
        if (d && !/^\d{4}-\d{2}-\d{2}$/.test(d)) fail(400, "Fecha inválida (AAAA-MM-DD)");
        s.yape.validUntil = d || null;
      }
      save();
      return structuredClone(s);
    },
    async putYapeQr(file) {
      await ready;
      if (file.size === 0 || file.size > 1_000_000) fail(400, "Sube el QR (PNG o WebP, máximo 1 MB)");
      if (!/^image\/(png|webp)$/.test(file.type)) fail(400, "El QR debe ser PNG o WebP");
      const key = `qr-${rand()}`;
      await putBlob(key, file);
      const old = state.settings.yape.qr;
      if (old) await dropBlobs([old.replace(/^demo:/, "")]);
      state.settings.yape.qr = `demo:${key}`;
      save();
      return state.settings.yape.qr;
    },
    async publish() {
      await ready;
      return { products: Object.values(state.products).filter((p) => p.active).length };
    },
  };
}
