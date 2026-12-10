import { CATALOG_KEY, loadProduct, publishCatalog } from "./catalog.ts";
import { HttpError, json, matchPath } from "./http.ts";
import type { Env } from "./types.ts";

/** Rutas de solo lectura: cualquier visitante puede llamarlas, ninguna modifica datos. */
export async function publicRoutes(request: Request, env: Env, url: URL): Promise<Response> {
  if (request.method !== "GET" && request.method !== "HEAD") throw new HttpError(405, "Método no permitido");

  if (url.pathname === "/api/health") return json({ ok: true }, 200, { "cache-control": "no-store" });

  if (url.pathname === "/api/catalog") {
    let obj = await env.IMAGES.get(CATALOG_KEY);
    if (!obj) {
      await publishCatalog(env); // primer uso: genera el archivo una sola vez
      obj = await env.IMAGES.get(CATALOG_KEY);
    }
    if (!obj) throw new HttpError(503, "Catálogo no disponible");
    const headers = new Headers({
      "content-type": "application/json; charset=utf-8",
      "cache-control": "public, max-age=60, stale-while-revalidate=600",
      etag: obj.httpEtag,
    });
    if (request.headers.get("if-none-match") === obj.httpEtag) return new Response(null, { status: 304, headers });
    return new Response(obj.body, { headers });
  }

  const detail = matchPath("/api/products/:key", url.pathname);
  if (detail) {
    const product = await loadProduct(env, detail.key, false);
    if (!product) throw new HttpError(404, "Producto no encontrado");
    return json(product, 200, { "cache-control": "public, max-age=60" });
  }
  throw new HttpError(404, "No encontrado");
}
