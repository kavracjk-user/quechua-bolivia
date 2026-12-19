import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import type { AdminApi, SlotFiles } from "../../src/features/admin/types.ts";

// Almacenamiento mínimo en memoria para ejecutar el modo demostración fuera del navegador.
function memoryStorage() {
  const map = new Map<string, string>();
  return { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v), removeItem: (k: string) => void map.delete(k) };
}
const g = globalThis as unknown as Record<string, unknown>;
const webp = (n = 4) => new Blob([new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50, ...new Array(n).fill(1)])], { type: "image/webp" });
const files = (spec = false): SlotFiles => (spec ? { medium: webp(), large: webp(), blur: null } : { thumb: webp(), medium: webp(), large: webp(), blur: "data:image/webp;base64,AAAA" });

let api: AdminApi;
beforeEach(async () => {
  g.localStorage = memoryStorage();
  g.sessionStorage = memoryStorage();
  const { createDemoApi } = await import("../../src/features/admin/api/demo");
  api = createDemoApi();
});

test("sesión de demostración", async () => {
  assert.equal(await api.me(), false);
  await assert.rejects(api.login("mala"), /incorrecta/);
  await api.login("demo1234");
  assert.equal(await api.me(), true);
  await api.logout();
  assert.equal(await api.me(), false);
});

test("producto con colores, frente, espalda y ficha", async () => {
  const p = await api.createProduct({ name: "Chaqueta térmica polar", categoryId: "chaquetas", gender: "mujer", price: 340, priceOriginal: 680 });
  assert.equal(p.id, "QB-0001");
  assert.equal(p.slug, "chaqueta-termica-polar");
  const color = await api.addColor(p.id, { name: "Gris", hex: "#4a4f55", sizes: "xs, s, m, xs" });
  assert.deepEqual(color.sizes, ["XS", "S", "M"]);

  const front = await api.putImage(color.id, "front", files());
  await api.putImage(color.id, "back", files());
  const spec = await api.putImage(color.id, "spec", files(true));
  assert.match(api.imageUrl(front, "thumb"), /^blob:/);
  assert.match(api.imageUrl(spec, "large"), /^blob:/);
  assert.equal(api.imageUrl(spec, "thumb"), "");

  // reemplazar el frente invalida el token anterior
  const front2 = await api.putImage(color.id, "front", files());
  assert.notEqual(front2, front);
  assert.equal(api.imageUrl(front, "thumb"), "");
  assert.match(api.imageUrl(front2, "thumb"), /^blob:/);

  const saved = await api.getProduct(p.id);
  assert.equal(saved.colors[0].front, front2);
  assert.equal(saved.colors[0].spec, spec);

  await api.deleteImage(color.id, "back");
  assert.equal((await api.getProduct(p.id)).colors[0].back, null);

  // eliminar el producto libera sus imágenes
  await api.deleteProduct(p.id);
  assert.equal(api.imageUrl(front2, "thumb"), "");
  await assert.rejects(api.getProduct(p.id), /no encontrado/i);
});

test("precios y validaciones", async () => {
  await assert.rejects(api.createProduct({ name: "x" }), /nombre/);
  await assert.rejects(api.createProduct({ name: "Mal precio", price: 500, priceOriginal: 400 }), /anterior/);
  const p = await api.createProduct({ name: "Cuerda para saltar", price: 330, priceOriginal: 450 });
  await assert.rejects(api.createProduct({ name: "Duplicado", id: "qb-0001" }), /Ya existe/);
  const cleared = await api.updateProduct(p.id, { price: null });
  assert.equal(cleared.price, null);
  assert.equal(cleared.priceOriginal, null);
});

test("lista: búsqueda, categoría, estado y paginación", async () => {
  for (let i = 1; i <= 30; i++) await api.createProduct({ name: `Producto ${i}`, categoryId: i % 2 ? "chaquetas" : "mochilas", active: i % 3 !== 0 });
  const all = await api.listProducts({ pageSize: 25 });
  assert.equal(all.total, 30);
  assert.equal(all.items.length, 25);
  assert.equal((await api.listProducts({ page: 2, pageSize: 25 })).items.length, 5);
  assert.equal((await api.listProducts({ category: "mochilas" })).total, 15);
  assert.equal((await api.listProducts({ status: "draft" })).total, 10);
  assert.equal((await api.listProducts({ q: "producto 7" })).total, 1);
  assert.equal((await api.listProducts({ q: "QB-0030" })).total, 1);
});

test("ajustes, categorías y QR de Yape", async () => {
  await assert.rejects(api.updateSettings({ whatsapp: "abc" }), /WhatsApp/);
  const s = await api.updateSettings({ whatsapp: "+591 727-73887", email: "contacto.quechuabolivia@gmail.com", yapeHolder: "Quechua Bolivia", yapeValidUntil: "2029-12-31" });
  assert.equal(s.whatsapp, "59172773887");
  await assert.rejects(api.updateSettings({ yapeValidUntil: "31/12/2029" }), /Fecha/);
  const cat = await api.createCategory("Natación");
  assert.equal(cat.id, "natacion");
  assert.ok((await api.listCategories()).some((c) => c.id === "natacion"));
  await assert.rejects(api.createCategory("natación"), /existe/);
  await assert.rejects(api.putYapeQr(new File(["x"], "qr.gif", { type: "image/gif" })), /PNG o WebP/);
  const path = await api.putYapeQr(new File([new Uint8Array(100)], "qr.png", { type: "image/png" }));
  assert.match(api.qrUrl(path) ?? "", /^blob:/);
  const old = (await api.getSettings()).yape.qr;
  await api.putYapeQr(new File([new Uint8Array(100)], "qr2.png", { type: "image/png" }));
  assert.equal(api.qrUrl(old), null);
});

test("los datos persisten al recargar", async () => {
  const p = await api.createProduct({ name: "Persistente" });
  const { createDemoApi } = await import("../../src/features/admin/api/demo");
  const again = createDemoApi();
  assert.equal((await again.getProduct(p.id)).name, "Persistente");
});

test("categorías: renombrar conserva los productos y eliminar solo si está vacía", async () => {
  const cat = await api.createCategory("Categoria de prueba");
  const product = await api.createProduct({ name: "Carpa dos personas", categoryId: cat.id });
  await api.renameCategory(cat.id, "Categoria renombrada");
  assert.equal((await api.listCategories()).find((c) => c.id === cat.id)?.name, "Categoria renombrada");
  assert.equal((await api.getProduct(product.id)).category, cat.id);
  await assert.rejects(() => api.deleteCategory(cat.id), /hay productos/);
  await assert.rejects(() => api.renameCategory(cat.id, "x"), /entre 2 y 60/);
  await api.deleteProduct(product.id);
  await api.deleteCategory(cat.id);
  assert.equal((await api.listCategories()).some((c) => c.id === cat.id), false);
});
