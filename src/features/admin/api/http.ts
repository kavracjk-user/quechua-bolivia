import { ApiError, type AdminApi, type Size, type Slot, type SlotFiles } from "../types";

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = {};
  if (method !== "GET") headers["x-qb-admin"] = "1";
  let payload: BodyInit | undefined;
  if (body instanceof FormData) payload = body;
  else if (body !== undefined) { headers["content-type"] = "application/json"; payload = JSON.stringify(body); }
  let res: Response;
  try {
    res = await fetch(path, { method, headers, body: payload, credentials: "same-origin", cache: "no-store" });
  } catch {
    throw new ApiError(0, "Sin conexión con el servidor. Revisa tu internet.");
  }
  const data = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!res.ok) throw new ApiError(res.status, data?.error ?? `Error ${res.status}`);
  return data as T;
}

export function createHttpApi(): AdminApi {
  return {
    mode: "live",
    imageUrl: (token: string, size: Size) => `/img/${token}-${size}.webp`,
    qrUrl: (path) => path,
    async me() {
      try { await request("GET", "/api/admin/me"); return true; } catch (e) {
        if (e instanceof ApiError && e.status === 401) return false;
        throw e;
      }
    },
    async login(password) { await request("POST", "/api/admin/login", { password }); },
    async logout() { await request("POST", "/api/admin/logout", {}); },
    listProducts(query) {
      const p = new URLSearchParams();
      if (query.q) p.set("q", query.q);
      if (query.category) p.set("category", query.category);
      if (query.status) p.set("status", query.status);
      p.set("page", String(query.page ?? 1));
      p.set("pageSize", String(query.pageSize ?? 25));
      return request("GET", `/api/admin/products?${p}`);
    },
    getProduct: (id) => request("GET", `/api/admin/products/${encodeURIComponent(id)}`),
    createProduct: (input) => request("POST", "/api/admin/products", input),
    updateProduct: (id, input) => request("PATCH", `/api/admin/products/${encodeURIComponent(id)}`, input),
    async deleteProduct(id) { await request("DELETE", `/api/admin/products/${encodeURIComponent(id)}`); },
    addColor: (productId, input) => request("POST", `/api/admin/products/${encodeURIComponent(productId)}/colors`, input),
    updateColor: (id, input) => request("PATCH", `/api/admin/colors/${id}`, input),
    async deleteColor(id) { await request("DELETE", `/api/admin/colors/${id}`); },
    async putImage(colorId: number, slot: Slot, files: SlotFiles) {
      const form = new FormData();
      if (files.thumb) form.set("thumb", files.thumb, "thumb.webp");
      form.set("medium", files.medium, "medium.webp");
      form.set("large", files.large, "large.webp");
      if (files.blur) form.set("blur", files.blur);
      return (await request<{ token: string }>("PUT", `/api/admin/colors/${colorId}/images/${slot}`, form)).token;
    },
    async deleteImage(colorId, slot) { await request("DELETE", `/api/admin/colors/${colorId}/images/${slot}`); },
    listCategories: () => request("GET", "/api/admin/categories"),
    createCategory: (name) => request("POST", "/api/admin/categories", { name }),
    async renameCategory(id, name) { await request("PATCH", `/api/admin/categories/${encodeURIComponent(id)}`, { name }); },
    async deleteCategory(id) { await request("DELETE", `/api/admin/categories/${encodeURIComponent(id)}`); },
    getSettings: () => request("GET", "/api/admin/settings"),
    updateSettings: (input) => request("PUT", "/api/admin/settings", input),
    async putYapeQr(file) {
      const form = new FormData();
      form.set("qr", file, file.name);
      return (await request<{ qr: string }>("PUT", "/api/admin/settings/yape-qr", form)).qr;
    },
    async publish() {
      const res = await request<{ products: number }>("POST", "/api/admin/publish", {});
      return { products: res.products };
    },
  };
}
