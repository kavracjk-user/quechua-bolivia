import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { toStoreProduct, type SourceProduct } from "../../src/features/catalog/services/remote.ts";
import { isQrExpired } from "../../src/features/catalog/services/yape.ts";

const base: SourceProduct = { id: "QB-1", slug: "x", name: "X", category: null, gender: "na", price: null, priceOriginal: null, featured: false, colors: [] };

test("producto sin foto delantera no se publica en la tienda", () => {
  assert.equal(toStoreProduct(base), null);
  assert.equal(toStoreProduct({ ...base, colors: [{ name: "A", hex: null, front: null, back: "b" }] }), null);
});

test("colores sin frente se omiten y la categoría vacía cae en 'otros'", () => {
  const p = toStoreProduct({ ...base, colors: [{ name: "A", hex: null, front: null, back: "b" }, { name: "B", hex: "#fff", front: "f", back: null, sizes: ["M"] }] })!;
  assert.equal(p.categoryId, "otros");
  assert.equal(p.colorVariants?.length, 1);
  assert.equal(p.colorVariants![0].id, "QB-1-c1");
  assert.equal(p.colorVariants![0].hex, "#fff");
  assert.equal(p.imageBack, null);
});

test("vencimiento del QR: vale hasta el final del día indicado", () => {
  assert.equal(isQrExpired(null), false);
  assert.equal(isQrExpired("2029-12-31", new Date(2029, 11, 31, 23, 0)), false);
  assert.equal(isQrExpired("2029-12-31", new Date(2030, 0, 1, 0, 1)), true);
  assert.equal(isQrExpired("fecha mala"), false);
});

const g = globalThis as unknown as Record<string, unknown>;
const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }; };
const webp = () => new Blob([new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50, 1, 2])], { type: "image/webp" });

beforeEach(() => { g.localStorage = mem(); g.sessionStorage = mem(); });

test("modo demostración: sin datos usa los ejemplos; con datos del panel muestra los activos", async () => {
  const { loadDemoStore } = await import("../../src/features/catalog/services/remote.ts");
  assert.equal(await loadDemoStore(), null);

  const { createDemoApi } = await import("../../src/features/admin/api/demo.ts");
  const api = createDemoApi();
  const a = await api.createProduct({ name: "Chaqueta demo", categoryId: "chaquetas", gender: "varon", price: 100, active: true });
  const color = await api.addColor(a.id, { name: "Azul", sizes: "M,L" });
  await api.putImage(color.id, "front", { thumb: webp(), medium: webp(), large: webp(), blur: null });
  await api.createProduct({ name: "Borrador", active: false });
  await api.updateSettings({ whatsapp: "+59172773887", yapeHolder: "Tienda" });

  const store = await loadDemoStore();
  assert.ok(store);
  assert.equal(store.products.length, 1);
  assert.equal(store.products[0].name, "Chaqueta demo");
  assert.equal(store.products[0].gender, "varon");
  assert.deepEqual(store.products[0].sizes, ["M", "L"]);
  assert.equal(store.detailed, true);
  assert.equal(store.settings.whatsapp, "59172773887");
});

test("enlace compartido: usa el código, se codifica y no admite nada más", async () => {
  const { buildProductUrl, buildPaymentMessage } = await import("../../src/lib/whatsapp.ts");
  assert.equal(buildProductUrl("QB-0002", "https://tienda.test/"), "https://tienda.test/?producto=QB-0002");
  assert.equal(buildProductUrl('x"><script>', "https://tienda.test"), "https://tienda.test/?producto=x%22%3E%3Cscript%3E");
  const p = toStoreProduct({ ...base, price: 200, colors: [{ name: "A", hex: null, front: "f", back: null }] })!;
  assert.match(buildPaymentMessage(p, { color: "Celeste", url: "https://tienda.test/?producto=QB-1" }), /Color: Celeste[\s\S]*Monto: Bs\. 200[\s\S]*producto=QB-1/);
});
