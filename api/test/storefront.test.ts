// Contrato entre la API y la tienda pública: lo que el panel publica es lo que el sitio lee.
import assert from "node:assert/strict";
import { test } from "node:test";
import { fetchLiveDetail, fetchLiveStore } from "../../src/features/catalog/services/remote.ts";
import { call, imageForm, loginCookie, makeEnv } from "./helpers.ts";

test("el catálogo publicado se lee en la tienda: colores, imágenes, precios, tallas, ficha y QR", async () => {
  const { env } = await makeEnv();
  const cookie = await loginCookie(env);
  const json = async (res: Response) => (await res.json()) as Record<string, unknown> & { id: string; slug: string };

  await call(env, "POST", "/api/admin/categories", { cookie, json: { name: "Chaquetas" } });
  await call(env, "PUT", "/api/admin/settings", { cookie, json: { whatsapp: "+59172773887", yapeHolder: "Quechua Bolivia", yapeValidUntil: "2029-12-31" } });
  const qr = new FormData(); qr.set("qr", new Blob([new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50, 1])], { type: "image/webp" }), "qr.webp");
  assert.equal((await call(env, "PUT", "/api/admin/settings/yape-qr", { cookie, form: qr })).status, 200);

  const product = await json(await call(env, "POST", "/api/admin/products", { cookie, json: { name: "Chaqueta polar", description: "Abrigada", categoryId: "chaquetas", gender: "mujer", price: 340, priceOriginal: 680 } }));
  const gris = await json(await call(env, "POST", `/api/admin/products/${product.id}/colors`, { cookie, json: { name: "Gris", hex: "#4a4f55", sizes: "S,M" } }));
  const rojo = await json(await call(env, "POST", `/api/admin/products/${product.id}/colors`, { cookie, json: { name: "Rojo", sizes: "M,L" } }));
  for (const [id, slots] of [[gris.id, ["front", "back", "spec"]], [rojo.id, ["front"]]] as const) {
    for (const slot of slots) {
      const sizes = slot === "spec" ? ["medium", "large"] : ["thumb", "medium", "large"];
      assert.equal((await call(env, "PUT", `/api/admin/colors/${id}/images/${slot}`, { cookie, form: imageForm(sizes) })).status, 200);
    }
  }
  // sin foto delantera no se muestra
  await call(env, "POST", "/api/admin/products", { cookie, json: { name: "Sin foto", categoryId: "chaquetas" } });
  await call(env, "POST", "/api/admin/publish", { cookie });

  const fetcher = ((input: string) => call(env, "GET", input)) as unknown as typeof fetch;
  const store = await fetchLiveStore(fetcher);
  assert.ok(store);
  assert.equal(store.products.length, 1);
  assert.deepEqual(store.categories, [{ id: "chaquetas", name: "Chaquetas" }]);
  assert.equal(store.settings.whatsapp, "59172773887");
  assert.equal(store.settings.yape.holder, "Quechua Bolivia");
  assert.match(store.settings.yape.qrUrl ?? "", /^\/img\/settings\/yape-/);

  const p = store.products[0];
  assert.equal(p.price, 340); assert.equal(p.priceOriginal, 680); assert.equal(p.gender, "mujer");
  assert.equal(p.colorVariants?.length, 2);
  assert.match(p.thumbnail ?? "", /^\/img\/.+-thumb\.webp$/);
  assert.match(p.imageFront, /-medium\.webp$/);
  assert.ok(p.imageBack);
  assert.equal(p.description, ""); // el catálogo liviano no trae descripción

  // detalle al abrir el producto: descripción, tallas y ficha
  const detail = await fetchLiveDetail(p.slug, fetcher);
  assert.ok(detail);
  assert.equal(detail.description, "Abrigada");
  assert.deepEqual(detail.sizes, ["S", "M", "L"]);
  const [g, r] = detail.colorVariants!;
  assert.ok(g.specImage && g.specImageLarge);
  assert.equal(r.specImage, null);
  assert.deepEqual(g.unavailableSizes, ["L"]);
  assert.deepEqual(r.unavailableSizes, ["S"]);
  assert.equal(g.id, p.colorVariants![0].id); // ids estables entre catálogo y detalle
});

test("si la API no responde la tienda recibe null y usa los productos de ejemplo", async () => {
  assert.equal(await fetchLiveStore((async () => new Response("x", { status: 503 })) as unknown as typeof fetch), null);
  assert.equal(await fetchLiveStore((async () => { throw new Error("sin red"); }) as unknown as typeof fetch), null);
  assert.equal(await fetchLiveDetail("nada", (async () => new Response("{}", { status: 404 })) as unknown as typeof fetch), null);
});

test("fotos laterales: se guardan, salen en el catálogo y en orden de giro, y se borran con el color", async () => {
  const { env, images } = await makeEnv();
  const cookie = await loginCookie(env);
  const json = async (res: Response) => (await res.json()) as { id: string | number; slug: string };
  await call(env, "POST", "/api/admin/categories", { cookie, json: { name: "Calzado" } });
  const product = await json(await call(env, "POST", "/api/admin/products", { cookie, json: { name: "Zapato", categoryId: "calzado", price: 100 } }));
  const color = await json(await call(env, "POST", `/api/admin/products/${product.id}/colors`, { cookie, json: { name: "Negro" } }));
  for (const slot of ["front", "back", "left", "right"]) {
    assert.equal((await call(env, "PUT", `/api/admin/colors/${color.id}/images/${slot}`, { cookie, form: imageForm(["thumb", "medium", "large"]) })).status, 200, slot);
  }
  assert.equal(images.keys("img/").length, 12);
  await call(env, "POST", "/api/admin/publish", { cookie });

  const fetcher = ((input: string) => call(env, "GET", input)) as unknown as typeof fetch;
  const store = await fetchLiveStore(fetcher);
  const views = store!.products[0].colorVariants![0].views!;
  assert.deepEqual(views.map((v) => v.key), ["front", "left", "back", "right"]);
  assert.match(views[1].src, /^\/img\/\d+-left-[0-9a-f]{8}-medium\.webp$/);
  assert.match(views[3].thumb, /-right-[0-9a-f]{8}-thumb\.webp$/);

  // quitar un lateral limpia R2 y lo saca de la lista
  assert.equal((await call(env, "DELETE", `/api/admin/colors/${color.id}/images/left`, { cookie })).status, 200);
  assert.equal(images.keys("img/").length, 9);
  await call(env, "POST", "/api/admin/publish", { cookie });
  const again = await fetchLiveStore(fetcher);
  assert.deepEqual(again!.products[0].colorVariants![0].views!.map((v) => v.key), ["front", "back", "right"]);

  assert.equal((await call(env, "DELETE", `/api/admin/colors/${color.id}`, { cookie })).status, 200);
  assert.equal(images.keys("img/").length, 0);
});
