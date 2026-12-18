import assert from "node:assert/strict";
import { gzipSync } from "node:zlib";
import { test } from "node:test";
import { createSession, hashPassword, verifyPassword, verifySession } from "../src/auth.ts";
import { call, imageForm, loginCookie, makeEnv, PASSWORD } from "./helpers.ts";

const BLUR = "data:image/webp;base64,UklGRhoAAABXRUJQVlA4IA4AAAAwAQCdASoBAAEAAUAmJaQAA3AA/v89WAAAAA==";

test("contraseña: hash correcto, incorrecto y formato inválido", async () => {
  const h = await hashPassword("abc12345", 1000);
  assert.equal(await verifyPassword("abc12345", h), true);
  assert.equal(await verifyPassword("otra", h), false);
  assert.equal(await verifyPassword("abc12345", "basura"), false);
  assert.equal(await verifyPassword("abc12345", h.replace("$1000$", "$999999$")), false);
});

test("sesión: válida, manipulada y vencida", async () => {
  const t = await createSession("s3cret", 1_000_000);
  assert.equal(await verifySession("s3cret", t, 1_000_000), true);
  assert.equal(await verifySession("otro", t, 1_000_000), false);
  assert.equal(await verifySession("s3cret", t.replace(/.$/, "x"), 1_000_000), false);
  assert.equal(await verifySession("s3cret", t, 1_000_000 + 13 * 3600 * 1000), false);
  assert.equal(await verifySession("s3cret", undefined), false);
});

test("un visitante no puede modificar nada", async () => {
  const { env } = await makeEnv();
  // rutas públicas: solo lectura
  assert.equal((await call(env, "POST", "/api/catalog", { json: {} })).status, 405);
  assert.equal((await call(env, "DELETE", "/api/products/QB-0001")).status, 405);
  // rutas de admin sin sesión
  for (const [m, p] of [["POST", "/api/admin/products"], ["PATCH", "/api/admin/products/QB-0001"], ["DELETE", "/api/admin/products/QB-0001"],
    ["PUT", "/api/admin/settings"], ["POST", "/api/admin/publish"], ["PUT", "/api/admin/colors/1/images/front"], ["GET", "/api/admin/products"]] as const) {
    const res = await call(env, m, p, { json: {} });
    assert.equal(res.status, 401, `${m} ${p}`);
  }
  // sin el encabezado anti-CSRF ni siquiera se evalúa
  assert.equal((await call(env, "POST", "/api/admin/products", { json: {}, csrf: false })).status, 403);
  // cookie falsa
  assert.equal((await call(env, "GET", "/api/admin/me", { cookie: "qb_session=9999999999.firmafalsa" })).status, 401);
});

test("login: contraseña incorrecta, bloqueo tras 8 intentos y cookie segura", async () => {
  const { env } = await makeEnv();
  for (let i = 0; i < 8; i++) assert.equal((await call(env, "POST", "/api/admin/login", { json: { password: "mala" } })).status, 401);
  assert.equal((await call(env, "POST", "/api/admin/login", { json: { password: PASSWORD } })).status, 429);

  const fresh = await makeEnv();
  const ok = await call(fresh.env, "POST", "/api/admin/login", { json: { password: PASSWORD } });
  assert.equal(ok.status, 200);
  const cookie = ok.headers.get("set-cookie") ?? "";
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /SameSite=Strict/);
  assert.match(cookie, /Secure/);
  const me = await call(fresh.env, "GET", "/api/admin/me", { cookie: cookie.split(";")[0] });
  assert.equal(me.status, 200);
});

test("CSRF: origen ajeno rechazado aunque haya sesión", async () => {
  const { env } = await makeEnv();
  const cookie = await loginCookie(env);
  const res = await call(env, "POST", "/api/admin/products", { cookie, json: { name: "Chaqueta" }, headers: { origin: "https://malo.example" } });
  assert.equal(res.status, 403);
});

test("flujo completo: categoría → producto → color → imágenes → publicar → lectura pública", async () => {
  const { env, images } = await makeEnv();
  const cookie = await loginCookie(env);

  assert.equal((await call(env, "POST", "/api/admin/categories", { cookie, json: { name: "Chaquetas" } })).status, 201);
  const created = await call(env, "POST", "/api/admin/products", { cookie, json: { name: "Chaqueta térmica polar", categoryId: "chaquetas", gender: "mujer", price: 340, priceOriginal: 680 } });
  assert.equal(created.status, 201);
  const product = await created.json();
  assert.equal(product.id, "QB-0001");
  assert.equal(product.slug, "chaqueta-termica-polar");

  const colorRes = await call(env, "POST", "/api/admin/products/QB-0001/colors", { cookie, json: { name: "Gris", hex: "#4a4f55", sizes: "xs, s, m" } });
  assert.equal(colorRes.status, 201);
  const color = await colorRes.json();
  assert.deepEqual(color.sizes, ["XS", "S", "M"]);

  // validaciones de imagen
  const bad = new FormData(); for (const s of ["thumb", "medium", "large"]) bad.set(s, new Blob(["no es webp"], { type: "image/webp" }));
  assert.equal((await call(env, "PUT", `/api/admin/colors/${color.id}/images/front`, { cookie, form: bad })).status, 400);
  assert.equal((await call(env, "PUT", `/api/admin/colors/${color.id}/images/front`, { cookie, form: imageForm(["thumb", "medium", "large"], { skip: "thumb" }) })).status, 400);
  assert.equal((await call(env, "PUT", `/api/admin/colors/${color.id}/images/lateral`, { cookie, form: imageForm(["thumb", "medium", "large"]) })).status, 404);

  const front = await call(env, "PUT", `/api/admin/colors/${color.id}/images/front`, { cookie, form: imageForm(["thumb", "medium", "large"], { blur: BLUR }) });
  assert.equal(front.status, 200);
  const frontToken = (await front.json()).token as string;
  assert.equal((await call(env, "PUT", `/api/admin/colors/${color.id}/images/back`, { cookie, form: imageForm(["thumb", "medium", "large"]) })).status, 200);
  assert.equal((await call(env, "PUT", `/api/admin/colors/${color.id}/images/spec`, { cookie, form: imageForm(["medium", "large"]) })).status, 200);
  assert.equal(images.keys("img/").length, 8);

  // borrador: no aparece en el catálogo
  await call(env, "POST", "/api/admin/products", { cookie, json: { name: "Borrador", active: false } });

  const pub = await call(env, "POST", "/api/admin/publish", { cookie });
  assert.equal((await pub.json()).products, 1);

  const cat = await call(env, "GET", "/api/catalog");
  assert.equal(cat.status, 200);
  assert.match(cat.headers.get("cache-control") ?? "", /max-age=60/);
  const catalog = await cat.json();
  assert.equal(catalog.products.length, 1);
  const p = catalog.products[0];
  assert.equal(p.price, 340); assert.equal(p.priceOriginal, 680); assert.equal(p.gender, "mujer");
  assert.deepEqual(Object.keys(p.colors[0]).sort(), ["b", "f", "h", "n"]);
  assert.equal(p.colors[0].f, frontToken);

  // 304 con ETag
  const etag = cat.headers.get("etag")!;
  assert.equal((await call(env, "GET", "/api/catalog", { headers: { "if-none-match": etag } })).status, 304);

  // detalle público: trae ficha y tallas; el borrador no existe
  const detail = await (await call(env, "GET", "/api/products/chaqueta-termica-polar")).json();
  assert.deepEqual(detail.colors[0].sizes, ["XS", "S", "M"]);
  assert.ok(detail.colors[0].spec);
  assert.equal((await call(env, "GET", "/api/products/QB-0002")).status, 404);

  // imágenes: inmutables, 304, y sin acceso a otras rutas
  const img = await call(env, "GET", `/img/${frontToken}-thumb.webp`);
  assert.equal(img.status, 200);
  assert.equal(img.headers.get("content-type"), "image/webp");
  assert.match(img.headers.get("cache-control") ?? "", /immutable/);
  assert.equal((await call(env, "GET", `/img/${frontToken}-thumb.webp`, { headers: { "if-none-match": img.headers.get("etag")! } })).status, 304);
  assert.equal((await call(env, "GET", "/img/../catalog/catalog.json")).status, 404);
  assert.equal((await call(env, "GET", "/img/catalog/catalog.json")).status, 404);

  // reemplazar el frente borra los archivos anteriores
  const again = await call(env, "PUT", `/api/admin/colors/${color.id}/images/front`, { cookie, form: imageForm(["thumb", "medium", "large"]) });
  assert.notEqual((await again.json()).token, frontToken);
  assert.equal(images.keys("img/").length, 8);
  assert.equal(images.store.has(`img/${frontToken}-thumb.webp`), false);

  // eliminar el producto limpia todas las imágenes
  assert.equal((await call(env, "DELETE", "/api/admin/products/QB-0001", { cookie })).status, 200);
  assert.equal(images.keys("img/").length, 0);
});

test("precios: validación, historial y 'consultar precio'", async () => {
  const { env, db } = await makeEnv();
  const cookie = await loginCookie(env);
  const bad = await call(env, "POST", "/api/admin/products", { cookie, json: { name: "Mal precio", price: 500, priceOriginal: 400 } });
  assert.equal(bad.status, 400);
  const ok = await call(env, "POST", "/api/admin/products", { cookie, json: { name: "Cuerda para saltar", price: 330, priceOriginal: 450 } });
  assert.equal(ok.status, 201);
  const upd = await call(env, "PATCH", "/api/admin/products/QB-0001", { cookie, json: { price: 300 } });
  assert.equal((await upd.json()).price, 300);
  const clear = await call(env, "PATCH", "/api/admin/products/QB-0001", { cookie, json: { price: null } });
  const cleared = await clear.json();
  assert.equal(cleared.price, null); assert.equal(cleared.priceOriginal, null);
  const rows = db.raw.prepare("SELECT price FROM price_history WHERE product_id='QB-0001' ORDER BY id").all();
  assert.deepEqual(rows.map((r) => r.price), [330, 300, null]);
  assert.equal((await call(env, "POST", "/api/admin/products", { cookie, json: { name: "Duplicado", id: "qb-0001" } })).status, 409);
  assert.equal((await call(env, "POST", "/api/admin/products", { cookie, json: { name: "Cat mala", categoryId: "nada" } })).status, 400);
});

test("ajustes: WhatsApp normalizado, QR de Yape y publicación", async () => {
  const { env, images } = await makeEnv();
  const cookie = await loginCookie(env);
  assert.equal((await call(env, "PUT", "/api/admin/settings", { cookie, json: { whatsapp: "abc" } })).status, 400);
  const res = await call(env, "PUT", "/api/admin/settings", { cookie, json: { whatsapp: "+591 712-34567", email: "contacto.quechuabolivia@gmail.com", yapeHolder: "Quechua Bolivia", yapeValidUntil: "2029-12-31" } });
  assert.equal((await res.json()).whatsapp, "59171234567");

  const form = new FormData();
  form.set("qr", new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3, 4, 5, 6])], { type: "image/png" }), "qr.png");
  const qr = await call(env, "PUT", "/api/admin/settings/yape-qr", { cookie, form });
  assert.equal(qr.status, 200);
  const qrPath = (await qr.json()).qr as string;
  assert.equal((await call(env, "GET", qrPath)).headers.get("content-type"), "image/png");

  await call(env, "POST", "/api/admin/publish", { cookie });
  const catalog = await (await call(env, "GET", "/api/catalog")).json();
  assert.deepEqual(catalog.settings, { whatsapp: "59171234567", email: "contacto.quechuabolivia@gmail.com", yape: { qr: qrPath, holder: "Quechua Bolivia", validUntil: "2029-12-31" } });

  // subir otro QR borra el anterior
  const form2 = new FormData();
  form2.set("qr", new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 9, 9, 9, 9, 9, 9])], { type: "image/png" }), "qr2.png");
  await call(env, "PUT", "/api/admin/settings/yape-qr", { cookie, form: form2 });
  assert.equal(images.keys("img/settings/").length, 1);
});

test("rendimiento: 1.500 productos × 3 colores", async () => {
  const { env, db } = await makeEnv();
  const cookie = await loginCookie(env);
  const raw = db.raw;
  raw.exec("BEGIN");
  raw.prepare("INSERT INTO categories (id, name) VALUES ('c1','Chaquetas')").run();
  const insP = raw.prepare("INSERT INTO products (id, slug, name, category_id, gender, price, price_original) VALUES (?,?,?,?,?,?,?)");
  const insC = raw.prepare("INSERT INTO product_colors (product_id, name, hex, sizes, front, back, spec, blur) VALUES (?,?,?,?,?,?,?,?)");
  let colorId = 0;
  for (let i = 1; i <= 1500; i++) {
    const id = `QB-${String(i).padStart(4, "0")}`;
    insP.run(id, `producto-de-prueba-numero-${i}`, `Producto de prueba número ${i} para medir`, "c1", i % 2 ? "mujer" : "varon", 340, 680);
    for (const name of ["Negro", "Azul", "Gris"]) {
      colorId++;
      const r = Math.random().toString(16).slice(2, 10);
      insC.run(id, name, "#1f3a5f", "XS,S,M,L,XL", `${colorId}-front-${r}`, `${colorId}-back-${r}`, `${colorId}-spec-${r}`, BLUR);
    }
  }
  raw.exec("COMMIT");

  const t0 = performance.now();
  const pub = await call(env, "POST", "/api/admin/publish", { cookie });
  const ms = performance.now() - t0;
  assert.equal((await pub.json()).products, 1500);
  const text = await (await call(env, "GET", "/api/catalog")).text();
  const kb = Buffer.byteLength(text) / 1000;
  const gz = gzipSync(text).length / 1000;
  console.log(`   catálogo 1.500×3: ${kb.toFixed(0)} KB sin comprimir, ${gz.toFixed(0)} KB gzip, publicado en ${ms.toFixed(0)} ms`);
  assert.ok(gz < 250, `catálogo comprimido demasiado grande: ${gz} KB`);
  assert.equal(JSON.parse(text).products.length, 1500);

  // el panel pagina y busca sin cargar todo
  const page = await (await call(env, "GET", "/api/admin/products?page=2&pageSize=50&q=prueba", { cookie })).json();
  assert.equal(page.items.length, 50); assert.equal(page.total, 1500);
  const found = await (await call(env, "GET", "/api/admin/products?q=QB-0777", { cookie })).json();
  assert.equal(found.total, 1);
});

test("seguridad: cabeceras en API e imágenes y sin caché en el panel", async () => {
  const { env } = await makeEnv();
  const { withSecurityHeaders } = await import("../src/index.ts");
  const wrap = async (path: string, init?: { cookie?: string }) => {
    const res = await call(env, "GET", path, init);
    return withSecurityHeaders(res, new URL(`https://tienda.test${path}`));
  };
  const pub = await wrap("/api/health");
  assert.equal(pub.headers.get("x-content-type-options"), "nosniff");
  assert.match(pub.headers.get("content-security-policy") ?? "", /default-src 'none'/);
  assert.equal(pub.headers.get("cross-origin-resource-policy"), "same-origin");
  const admin = await wrap("/api/admin/me");
  assert.equal(admin.status, 401);
  assert.equal(admin.headers.get("cache-control"), "no-store");
});

test("auditoría: registra inicios de sesión y borrados, y el freno global corta ataques repartidos", async () => {
  const { env } = await makeEnv();
  await call(env, "POST", "/api/admin/login", { json: { password: "mala" } });
  const cookie = await loginCookie(env);
  const created = await call(env, "POST", "/api/admin/products", { cookie, json: { name: "Gorro de prueba" } });
  const id = ((await created.json()) as { id: string }).id;
  assert.equal((await call(env, "DELETE", `/api/admin/products/${id}`, { cookie })).status, 200);
  const audit = (await (await call(env, "GET", "/api/admin/audit", { cookie })).json()) as { items: { action: string }[] };
  const actions = audit.items.map((i) => i.action);
  assert.ok(actions.includes("login_fallido") && actions.includes("login_ok"));
  assert.ok(actions.some((a) => a.startsWith("DELETE ")));
  assert.equal((await call(env, "GET", "/api/admin/audit")).status, 401);

  // 40 fallos desde IP distintas bloquean el inicio de sesión para todos
  const attack = await makeEnv();
  for (let i = 0; i < 40; i++) {
    await attack.env.DB.prepare("INSERT INTO login_attempts (ip, at) VALUES (?, ?)").bind(`9.9.9.${i}`, Date.now()).run();
  }
  assert.equal((await call(attack.env, "POST", "/api/admin/login", { json: { password: PASSWORD } })).status, 429);
});
