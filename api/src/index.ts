import { adminRoutes } from "./admin.ts";
import { HttpError, json } from "./http.ts";
import { serveImage } from "./images.ts";
import { publicRoutes } from "./public.ts";
import type { Env } from "./types.ts";

export async function handle(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  try {
    if (url.pathname.startsWith("/img/")) return await serveImage(request, env, url.pathname);
    if (url.pathname.startsWith("/api/admin/")) return await adminRoutes(request, env, url);
    if (url.pathname.startsWith("/api/")) return await publicRoutes(request, env, url);
    if (env.ASSETS) return await env.ASSETS.fetch(request);
    return json({ error: "No encontrado" }, 404);
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.message }, e.status, { "cache-control": "no-store" });
    console.error(e);
    return json({ error: "Error interno" }, 500, { "cache-control": "no-store" });
  }
}

/** Cabeceras de seguridad para lo que responde el Worker (la API y las imágenes). Las páginas llevan las suyas desde public/_headers. */
export function withSecurityHeaders(response: Response, url: URL): Response {
  if (response.status === 101) return response;
  const out = new Response(response.body, response);
  out.headers.set("x-content-type-options", "nosniff");
  out.headers.set("referrer-policy", "strict-origin-when-cross-origin");
  out.headers.set("cross-origin-resource-policy", "same-origin");
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/img/")) out.headers.set("content-security-policy", "default-src 'none'; frame-ancestors 'none'");
  if (url.pathname.startsWith("/api/admin/")) out.headers.set("cache-control", "no-store");
  return out;
}

export default { fetch: async (request: Request, env: Env) => withSecurityHeaders(await handle(request, env), new URL(request.url)) };
