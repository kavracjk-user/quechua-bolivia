import { clearCookie, createSession, parseSessionToken, sessionCookie, verifyPassword, verifySession } from "./auth.ts";
import { loadProduct, loadSettings, publicSettings, publishCatalog, toColor } from "./catalog.ts";
import { HttpError, json, matchPath, readJson } from "./http.ts";
import { allTokens, deleteTokens, isSlot, isWebp, keysFor, newToken, randomHex, readSlotUpload, SLOT_COLUMN, storeSlot, tokenOf, type Slot } from "./images.ts";
import type { Env } from "./types.ts";
import { checkPrices, gender, hex, intOrNull, optStr, productCode, sizes, slugify, str } from "./validate.ts";

const NO_STORE = { "cache-control": "no-store" };
interface ProductRow {
  id: string; slug: string; name: string; description: string; category_id: string | null; gender: string;
  price: number | null; price_original: number | null; active: number; featured: number;
}
interface ColorRow {
  id: number; product_id: string; name: string; hex: string | null; sizes: string;
  front: string | null; back: string | null; side_left: string | null; side_right: string | null; spec: string | null; blur: string | null; sort_order: number;
}

const ok = (data: unknown = { ok: true }, status = 200, headers: Record<string, string> = {}) => json(data, status, { ...NO_STORE, ...headers });

function assertSameOrigin(request: Request, env: Env, url: URL) {
  const origin = request.headers.get("origin");
  if (origin && origin !== url.origin && origin !== env.ALLOWED_ORIGIN) throw new HttpError(403, "Origen no permitido");
  if (request.headers.get("x-qb-admin") !== "1") throw new HttpError(403, "Solicitud no permitida");
}

const clientIp = (request: Request) => request.headers.get("cf-connecting-ip") ?? "local";

/** Anota una acción del panel. Nunca falla la petición si el registro no se puede escribir. */
async function audit(env: Env, request: Request, action: string, detail = ""): Promise<void> {
  try {
    const now = Date.now();
    await env.DB.prepare("INSERT INTO audit_log (at, ip, action, detail) VALUES (?, ?, ?, ?)").bind(now, clientIp(request), action, detail.slice(0, 200)).run();
    if (Math.random() < 0.02) await env.DB.prepare("DELETE FROM audit_log WHERE at < ?").bind(now - 90 * 86_400_000).run();
  } catch {
    // la tabla puede no existir todavía (migración pendiente)
  }
}

async function login(request: Request, env: Env, url: URL): Promise<Response> {
  const ip = clientIp(request);
  const now = Date.now();
  await env.DB.prepare("DELETE FROM login_attempts WHERE at < ?").bind(now - 86_400_000).run();
  const recent = await env.DB.prepare("SELECT COUNT(*) AS n FROM login_attempts WHERE ip = ? AND at > ?").bind(ip, now - 600_000).first<{ n: number }>();
  if ((recent?.n ?? 0) >= 8) throw new HttpError(429, "Demasiados intentos. Espera 10 minutos.");
  // freno global: un ataque repartido en muchas IP también se detiene
  const global = await env.DB.prepare("SELECT COUNT(*) AS n FROM login_attempts WHERE at > ?").bind(now - 600_000).first<{ n: number }>();
  if ((global?.n ?? 0) >= 40) throw new HttpError(429, "Demasiados intentos. Espera unos minutos.");
  const body = await readJson(request);
  const password = typeof body.password === "string" ? body.password : "";
  if (!password || !(await verifyPassword(password, env.ADMIN_PASSWORD_HASH))) {
    await env.DB.prepare("INSERT INTO login_attempts (ip, at) VALUES (?, ?)").bind(ip, now).run();
    await audit(env, request, "login_fallido");
    throw new HttpError(401, "Contraseña incorrecta");
  }
  await env.DB.prepare("DELETE FROM login_attempts WHERE ip = ?").bind(ip).run();
  await audit(env, request, "login_ok");
  const token = await createSession(env.SESSION_SECRET, now);
  return ok({ ok: true }, 200, { "set-cookie": sessionCookie(token, url.protocol === "https:") });
}

async function categoryOrNull(env: Env, v: unknown): Promise<string | null> {
  if (v == null || v === "") return null;
  const id = str(v, "categoría", 1, 60);
  if (!(await env.DB.prepare("SELECT 1 AS x FROM categories WHERE id = ?").bind(id).first())) throw new HttpError(400, "La categoría no existe");
  return id;
}

async function nextCode(env: Env): Promise<string> {
  const row = await env.DB.prepare("SELECT MAX(CAST(SUBSTR(id, 4) AS INTEGER)) AS n FROM products WHERE id GLOB 'QB-[0-9]*'").first<{ n: number | null }>();
  return `QB-${String((row?.n ?? 0) + 1).padStart(4, "0")}`;
}

async function uniqueSlug(env: Env, name: string, id: string): Promise<string> {
  const base = slugify(name);
  for (const candidate of [base, `${base}-${id.toLowerCase()}`]) {
    if (!(await env.DB.prepare("SELECT 1 AS x FROM products WHERE slug = ?").bind(candidate).first())) return candidate;
  }
  return `${base}-${id.toLowerCase()}-${randomHex(2)}`;
}

const description = (v: unknown) => (typeof v === "string" ? v.trim().slice(0, 2000) : "");

async function createProduct(env: Env, body: Record<string, unknown>) {
  const name = str(body.name, "nombre", 2, 120);
  const id = body.id ? productCode(body.id) : await nextCode(env);
  if (await env.DB.prepare("SELECT 1 AS x FROM products WHERE id = ?").bind(id).first()) throw new HttpError(409, `Ya existe el código ${id}`);
  const categoryId = await categoryOrNull(env, body.categoryId);
  const g = "gender" in body ? gender(body.gender) : "na";
  const price = intOrNull(body.price, "precio", 0, 1_000_000);
  const original = price == null ? null : intOrNull(body.priceOriginal, "precio anterior", 0, 1_000_000);
  checkPrices(price, original);
  const slug = await uniqueSlug(env, name, id);
  await env.DB.prepare(
    "INSERT INTO products (id, slug, name, description, category_id, gender, price, price_original, active, featured) VALUES (?,?,?,?,?,?,?,?,?,?)",
  ).bind(id, slug, name, description(body.description), categoryId, g, price, original, body.active === false ? 0 : 1, body.featured ? 1 : 0).run();
  if (price != null) await env.DB.prepare("INSERT INTO price_history (product_id, price, price_original) VALUES (?,?,?)").bind(id, price, original).run();
  return loadProduct(env, id, true);
}

async function updateProduct(env: Env, id: string, body: Record<string, unknown>) {
  const cur = await env.DB.prepare("SELECT * FROM products WHERE id = ?").bind(id).first<ProductRow>();
  if (!cur) throw new HttpError(404, "Producto no encontrado");
  const price = "price" in body ? intOrNull(body.price, "precio", 0, 1_000_000) : cur.price;
  let original = "priceOriginal" in body ? intOrNull(body.priceOriginal, "precio anterior", 0, 1_000_000) : cur.price_original;
  if (price == null) original = null;
  checkPrices(price, original);
  const next = {
    name: "name" in body ? str(body.name, "nombre", 2, 120) : cur.name,
    description: "description" in body ? description(body.description) : cur.description,
    category: "categoryId" in body ? await categoryOrNull(env, body.categoryId) : cur.category_id,
    gender: "gender" in body ? gender(body.gender) : cur.gender,
    active: "active" in body ? (body.active ? 1 : 0) : cur.active,
    featured: "featured" in body ? (body.featured ? 1 : 0) : cur.featured,
  };
  await env.DB.prepare(
    "UPDATE products SET name=?, description=?, category_id=?, gender=?, price=?, price_original=?, active=?, featured=?, updated_at=datetime('now') WHERE id=?",
  ).bind(next.name, next.description, next.category, next.gender, price, original, next.active, next.featured, id).run();
  if (price !== cur.price || original !== cur.price_original) {
    await env.DB.prepare("INSERT INTO price_history (product_id, price, price_original) VALUES (?,?,?)").bind(id, price, original).run();
  }
  return loadProduct(env, id, true);
}

async function deleteProduct(env: Env, id: string) {
  const colors = (await env.DB.prepare("SELECT * FROM product_colors WHERE product_id = ?").bind(id).all<ColorRow>()).results;
  const res = await env.DB.prepare("DELETE FROM products WHERE id = ?").bind(id).run();
  if (!res.success) throw new HttpError(500, "No se pudo eliminar");
  await deleteTokens(env, colors.flatMap(allTokens));
}

async function listProducts(env: Env, url: URL) {
  const q = (url.searchParams.get("q") ?? "").trim().slice(0, 60);
  const category = url.searchParams.get("category");
  const status = url.searchParams.get("status");
  const page = Math.max(1, Number(url.searchParams.get("page")) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(url.searchParams.get("pageSize")) || 50));
  const where: string[] = [];
  const args: unknown[] = [];
  if (q) {
    const words = q.split(/\s+/).filter(Boolean).slice(0, 6);
    for (const word of words) {
      const like = `%${word.replace(/[!%_]/g, "!$&")}%`;
      where.push("(name LIKE ? ESCAPE '!' OR id LIKE ? ESCAPE '!' OR description LIKE ? ESCAPE '!' OR EXISTS (SELECT 1 FROM categories c WHERE c.id = category_id AND c.name LIKE ? ESCAPE '!'))");
      args.push(like, like, like, like);
    }
  }
  if (category) { where.push("category_id = ?"); args.push(category); }
  if (status === "active") where.push("active = 1");
  if (status === "draft") where.push("active = 0");
  const clause = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const total = (await env.DB.prepare(`SELECT COUNT(*) AS n FROM products ${clause}`).bind(...args).first<{ n: number }>())?.n ?? 0;
  const rows = (await env.DB.prepare(`SELECT * FROM products ${clause} ORDER BY updated_at DESC, id LIMIT ? OFFSET ?`)
    .bind(...args, pageSize, (page - 1) * pageSize).all<ProductRow>()).results;
  const colors = rows.length
    ? (await env.DB.prepare(`SELECT * FROM product_colors WHERE product_id IN (${rows.map(() => "?").join(",")}) ORDER BY sort_order, id`)
        .bind(...rows.map((r) => r.id)).all<ColorRow>()).results
    : [];
  const items = rows.map((r) => ({
    id: r.id, slug: r.slug, name: r.name, category: r.category_id, gender: r.gender, price: r.price,
    priceOriginal: r.price_original, active: r.active === 1, featured: r.featured === 1,
    colors: colors.filter((c) => c.product_id === r.id).map(toColor),
  }));
  return { items, total, page, pageSize };
}

async function getColor(env: Env, id: string): Promise<ColorRow> {
  const color = await env.DB.prepare("SELECT * FROM product_colors WHERE id = ?").bind(Number(id)).first<ColorRow>();
  if (!color) throw new HttpError(404, "Color no encontrado");
  return color;
}

async function putSlot(env: Env, request: Request, colorId: string, slotName: string) {
  if (!isSlot(slotName)) throw new HttpError(404, "Tipo de imagen desconocido");
  const slot: Slot = slotName;
  const color = await getColor(env, colorId);
  const upload = await readSlotUpload(request, slot);
  const token = newToken(color.id, slot);
  await storeSlot(env, token, slot, upload);
  if (slot === "front") await env.DB.prepare("UPDATE product_colors SET front = ?, blur = ? WHERE id = ?").bind(token, upload.blur, color.id).run();
  else await env.DB.prepare(`UPDATE product_colors SET ${SLOT_COLUMN[slot]} = ? WHERE id = ?`).bind(token, color.id).run();
  await env.DB.prepare("UPDATE products SET updated_at = datetime('now') WHERE id = ?").bind(color.product_id).run();
  await deleteTokens(env, [{ token: tokenOf(color, slot), slot }]);
  return { token, urls: keysFor(token, slot).map((k) => `/${k}`) };
}

async function clearSlot(env: Env, colorId: string, slotName: string) {
  if (!isSlot(slotName)) throw new HttpError(404, "Tipo de imagen desconocido");
  const slot: Slot = slotName;
  const color = await getColor(env, colorId);
  await env.DB.prepare(`UPDATE product_colors SET ${SLOT_COLUMN[slot]} = NULL${slot === "front" ? ", blur = NULL" : ""} WHERE id = ?`).bind(color.id).run();
  await deleteTokens(env, [{ token: tokenOf(color, slot), slot }]);
}

async function updateSettings(env: Env, body: Record<string, unknown>) {
  const entries: [string, string | null][] = [];
  if ("whatsapp" in body) {
    const raw = body.whatsapp == null ? "" : String(body.whatsapp).replace(/[\s()+-]/g, "");
    if (raw && !/^[1-9]\d{7,14}$/.test(raw)) throw new HttpError(400, "WhatsApp inválido: usa código de país, ej. 59171234567");
    entries.push(["whatsapp", raw || null]);
  }
  if ("email" in body) {
    const email = optStr(body.email, "correo", 120);
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, "Correo inválido");
    entries.push(["email", email]);
  }
  if ("yapeHolder" in body) entries.push(["yape_holder", optStr(body.yapeHolder, "titular", 80)]);
  if ("yapeValidUntil" in body) {
    const d = optStr(body.yapeValidUntil, "vencimiento", 10);
    if (d && !/^\d{4}-\d{2}-\d{2}$/.test(d)) throw new HttpError(400, "Fecha inválida (AAAA-MM-DD)");
    entries.push(["yape_valid_until", d]);
  }
  for (const [key, value] of entries) {
    if (value == null) await env.DB.prepare("DELETE FROM settings WHERE key = ?").bind(key).run();
    else await env.DB.prepare("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").bind(key, value).run();
  }
  return publicSettings(await loadSettings(env));
}

async function putYapeQr(env: Env, request: Request) {
  let form: FormData;
  try { form = await request.formData(); } catch { throw new HttpError(400, "Se esperaba un formulario con la imagen"); }
  const file = form.get("qr");
  if (!(file instanceof Blob) || file.size === 0 || file.size > 1_000_000) throw new HttpError(400, "Sube el QR (PNG o WebP, máximo 1 MB)");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const png = bytes.length > 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  if (!png && !isWebp(bytes)) throw new HttpError(400, "El QR debe ser PNG o WebP");
  const key = `img/settings/yape-${randomHex(4)}.${png ? "png" : "webp"}`;
  await env.IMAGES.put(key, bytes, { httpMetadata: { contentType: png ? "image/png" : "image/webp", cacheControl: "public, max-age=31536000, immutable" } });
  const old = (await loadSettings(env)).yape_qr;
  await env.DB.prepare("INSERT INTO settings (key, value) VALUES ('yape_qr', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").bind(`/${key}`).run();
  if (old) await env.IMAGES.delete(old.slice(1));
  return { qr: `/${key}` };
}

export async function adminRoutes(request: Request, env: Env, url: URL): Promise<Response> {
  const method = request.method;
  const path = url.pathname;
  if (method !== "GET") assertSameOrigin(request, env, url);

  if (method === "POST" && path === "/api/admin/login") return login(request, env, url);

  const token = parseSessionToken(request.headers.get("cookie"));
  if (!(await verifySession(env.SESSION_SECRET, token))) throw new HttpError(401, "Inicia sesión");

  let m: Record<string, string> | null;
  if (method === "GET" && path === "/api/admin/me") return ok();
  if (method === "GET" && path === "/api/admin/audit") {
    const rows = await env.DB.prepare("SELECT at, ip, action, detail FROM audit_log ORDER BY id DESC LIMIT 100").all();
    return ok({ items: rows.results });
  }
  if (method !== "GET" && (method === "DELETE" || path === "/api/admin/logout" || path === "/api/admin/publish" || path.startsWith("/api/admin/settings"))) {
    await audit(env, request, `${method} ${path}`.replace(/\/api\/admin/, ""));
  }
  if (method === "POST" && path === "/api/admin/logout") return ok({ ok: true }, 200, { "set-cookie": clearCookie(url.protocol === "https:") });
  if (method === "POST" && path === "/api/admin/publish") {
    const catalog = await publishCatalog(env);
    return ok({ version: catalog.version, products: catalog.products.length });
  }

  if (method === "GET" && path === "/api/admin/products") return ok(await listProducts(env, url));
  if (method === "POST" && path === "/api/admin/products") return ok(await createProduct(env, await readJson(request)), 201);
  if ((m = matchPath("/api/admin/products/:id", path))) {
    if (method === "GET") {
      const p = await loadProduct(env, m.id, true);
      if (!p) throw new HttpError(404, "Producto no encontrado");
      return ok(p);
    }
    if (method === "PATCH") return ok(await updateProduct(env, m.id.toUpperCase(), await readJson(request)));
    if (method === "DELETE") { await deleteProduct(env, m.id.toUpperCase()); return ok(); }
  }
  if (method === "POST" && (m = matchPath("/api/admin/products/:id/colors", path))) {
    const id = m.id.toUpperCase();
    if (!(await env.DB.prepare("SELECT 1 AS x FROM products WHERE id = ?").bind(id).first())) throw new HttpError(404, "Producto no encontrado");
    const count = (await env.DB.prepare("SELECT COUNT(*) AS n FROM product_colors WHERE product_id = ?").bind(id).first<{ n: number }>())?.n ?? 0;
    if (count >= 12) throw new HttpError(400, "Máximo 12 colores por producto");
    const body = await readJson(request);
    const res = await env.DB.prepare("INSERT INTO product_colors (product_id, name, hex, sizes, sort_order) VALUES (?,?,?,?,?) RETURNING id")
      .bind(id, str(body.name, "color", 1, 40), hex(body.hex), sizes(body.sizes), count).first<{ id: number }>();
    return ok(toColor(await getColor(env, String(res?.id))), 201);
  }
  if ((m = matchPath("/api/admin/colors/:id", path))) {
    if (method === "PATCH") {
      const cur = await getColor(env, m.id);
      const body = await readJson(request);
      await env.DB.prepare("UPDATE product_colors SET name=?, hex=?, sizes=?, sort_order=? WHERE id=?").bind(
        "name" in body ? str(body.name, "color", 1, 40) : cur.name,
        "hex" in body ? hex(body.hex) : cur.hex,
        "sizes" in body ? sizes(body.sizes) : cur.sizes,
        "sortOrder" in body ? (intOrNull(body.sortOrder, "orden", 0, 99) ?? 0) : cur.sort_order,
        cur.id,
      ).run();
      return ok(toColor(await getColor(env, m.id)));
    }
    if (method === "DELETE") {
      const cur = await getColor(env, m.id);
      await env.DB.prepare("DELETE FROM product_colors WHERE id = ?").bind(cur.id).run();
      await deleteTokens(env, allTokens(cur));
      return ok();
    }
  }
  if ((m = matchPath("/api/admin/colors/:id/images/:slot", path))) {
    if (method === "PUT") return ok(await putSlot(env, request, m.id, m.slot));
    if (method === "DELETE") { await clearSlot(env, m.id, m.slot); return ok(); }
  }

  if (method === "GET" && path === "/api/admin/settings") return ok(publicSettings(await loadSettings(env)));
  if (method === "PUT" && path === "/api/admin/settings") return ok(await updateSettings(env, await readJson(request)));
  if (method === "PUT" && path === "/api/admin/settings/yape-qr") return ok(await putYapeQr(env, request));

  if (method === "GET" && path === "/api/admin/categories") {
    return ok((await env.DB.prepare("SELECT id, name, sort_order AS sortOrder FROM categories ORDER BY sort_order, name").all()).results);
  }
  if (method === "POST" && path === "/api/admin/categories") {
    const body = await readJson(request);
    const name = str(body.name, "nombre", 2, 60);
    const id = slugify(typeof body.id === "string" && body.id ? body.id : name);
    if (await env.DB.prepare("SELECT 1 AS x FROM categories WHERE id = ?").bind(id).first()) throw new HttpError(409, "La categoría ya existe");
    await env.DB.prepare("INSERT INTO categories (id, name, sort_order) VALUES (?,?,?)").bind(id, name, intOrNull(body.sortOrder, "orden", 0, 999) ?? 0).run();
    return ok({ id, name }, 201);
  }
  if ((m = matchPath("/api/admin/categories/:id", path))) {
    if (method === "PATCH") {
      const cur = await env.DB.prepare("SELECT * FROM categories WHERE id = ?").bind(m.id).first<{ id: string; name: string; sort_order: number }>();
      if (!cur) throw new HttpError(404, "Categoría no encontrada");
      const body = await readJson(request);
      await env.DB.prepare("UPDATE categories SET name=?, sort_order=? WHERE id=?").bind(
        "name" in body ? str(body.name, "nombre", 2, 60) : cur.name,
        "sortOrder" in body ? (intOrNull(body.sortOrder, "orden", 0, 999) ?? 0) : cur.sort_order,
        m.id,
      ).run();
      return ok();
    }
    if (method === "DELETE") {
      const used = await env.DB.prepare("SELECT COUNT(*) AS n FROM products WHERE category_id = ?").bind(m.id).first<{ n: number }>();
      if ((used?.n ?? 0) > 0) throw new HttpError(409, "No se puede eliminar: hay productos en esta categoría");
      await env.DB.prepare("DELETE FROM categories WHERE id = ?").bind(m.id).run();
      return ok();
    }
  }
  throw new HttpError(404, "No encontrado");
}
