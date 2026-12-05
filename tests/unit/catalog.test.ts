import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { products } from "../../src/data/products";
import { categories } from "../../src/data/categories";
import { getActiveProducts, getFeaturedProducts, getProductById, getProductBySlug, getProductsByCategory } from "../../src/features/catalog/services/products";
import { buildWhatsAppMessage, buildWhatsAppUrl } from "../../src/lib/whatsapp";
import { formatCurrency } from "../../src/lib/formatCurrency";
import { site } from "../../src/config/site";
import { destinations } from "../../src/data/destinations";

test("Los paisajes de Bolivia tienen archivos locales, fuente y licencia identificadas", async () => {
  assert.equal(destinations.length, 4);
  for (const destination of destinations) {
    assert.ok(destination.region.endsWith("Bolivia"));
    assert.ok(destination.author); assert.ok(destination.license);
    assert.equal(new URL(destination.source).hostname, "commons.wikimedia.org");
    for (const path of [destination.image, destination.mobileImage, destination.cardImage]) await readFile(`public${path}`);
  }
});

test("Los seis productos tienen identificadores y slugs únicos, categoría válida e imágenes locales", async () => {
  assert.equal(products.length, 6);
  assert.equal(new Set(products.map((p) => p.id)).size, products.length);
  assert.equal(new Set(products.map((p) => p.slug)).size, products.length);
  for (const product of products) {
    assert.ok(categories.some((category) => category.id === product.categoryId));
    assert.ok(product.imageFront);
    for (const image of [product.imageFront, product.imageBack, product.showcaseImage, product.thumbnail, ...product.images, product.showcase?.background, product.showcase?.mobileBackground].filter(Boolean)) await readFile(`public${image}`);
  }
});
test("Los datos comerciales desconocidos se mantienen ausentes", () => {
  for (const product of products) {
    assert.equal(product.price, null); assert.equal(product.brand, null);
    assert.deepEqual(product.sizes, []); assert.deepEqual(product.colors, []);
  }
  assert.equal(site.whatsapp, null); assert.equal(site.address, null); assert.equal(site.hours, null); assert.equal(site.demo, true);
});
test("Inactivos se excluyen de todos los accesos y destacados admite cantidades nuevas", () => {
  const inactive = { ...products[0], id: "inactive", slug: "inactive", active: false, featured: true };
  const extra = { ...products[0], id: "new", slug: "new", active: true, featured: true };
  const source = [...products, inactive, extra];
  assert.equal(getActiveProducts(source).length, 7); assert.equal(getFeaturedProducts(source).length, 7);
  assert.equal(getProductById("inactive", source), undefined); assert.equal(getProductBySlug("inactive", source), undefined);
  assert.equal(getProductsByCategory("chaquetas", source).length, 2);
  assert.equal(getProductById("new", source)?.slug, "new");
});
test("Solo productos marcados como featured se incluyen en el visor", () => {
  assert.equal(getFeaturedProducts([{ ...products[0], featured: false }]).length, 0);
  assert.equal(getFeaturedProducts([]).length, 0);
});
test("Camping muestra una colección vacía sin inventar productos", () => { assert.deepEqual(getProductsByCategory("camping"), []); });
test("Búsqueda por código y slug", () => {
  assert.equal(getProductById("QB-001")?.slug, "chaqueta-acolchada-azul");
  assert.equal(getProductBySlug("calzado-senderismo-oscuro")?.id, "QB-006");
  assert.equal(getProductById("missing"), undefined);
});
test("WhatsApp codifica correctamente mensaje, código y caracteres especiales", () => {
  const message = buildWhatsAppMessage(products[0]);
  const url = buildWhatsAppUrl("+591 (700) 000-00", message);
  assert.ok(url); assert.equal(new URL(url).pathname, "/59170000000");
  assert.equal(new URL(url).searchParams.get("text"), message);
  assert.ok(message.includes("Código: QB-001")); assert.ok(message.includes("¿Podrían"));
});
test("Sin teléfono o con teléfono inválido no se crea enlace externo", () => {
  for (const phone of [null, "", "123", "invalid", "+591ABC123456", "00000000"]) assert.equal(buildWhatsAppUrl(phone, "Consulta"), null);
});
test("Tallas y colores solo se incluyen si están seleccionados y confirmados", () => {
  const product = { ...products[0], sizes: ["M", "L"], colors: ["Azul"] };
  assert.ok(buildWhatsAppMessage(product, { size: "M", color: "Azul" }).includes("Talla: M\nColor: Azul"));
  assert.ok(!buildWhatsAppMessage(product, { size: "XL", color: "Rojo" }).includes("Talla:"));
  assert.ok(!buildWhatsAppMessage(products[0], { size: "M" }).includes("Talla:"));
});
test("Precio desconocido y precio confirmado se formatean correctamente", () => {
  assert.equal(formatCurrency(null), "Consultar precio"); assert.ok(formatCurrency(150).includes("150")); assert.ok(!formatCurrency(0).includes("Consultar"));
});
test("Los recursos originales conservan sus hashes SHA-256", async () => {
  const hashes: Record<string, string> = JSON.parse(await readFile("artifacts/original-resources.sha256.json", "utf8"));
  for (const [path, expected] of Object.entries(hashes)) assert.equal(createHash("sha256").update(await readFile(path)).digest("hex"), expected, path);
});
