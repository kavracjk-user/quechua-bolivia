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

export default { fetch: (request: Request, env: Env) => handle(request, env) };
