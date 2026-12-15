import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createDemoApi } from "../../src/features/admin/api/demo";
import { importGeneratedCatalog } from "../../src/features/admin/lib/importGeneratedCatalog";
import { loadGeneratedCatalogStore, type GeneratedCatalogFile } from "../../src/features/catalog/services/remote";

async function localCatalogFetch(input: string | URL | Request): Promise<Response> {
  const url = typeof input === "string" ? input : input instanceof URL ? input.pathname : new URL(input.url).pathname;
  const rel = url.replace(/^\//, "");
  const buf = await readFile(`public/${rel}`);
  const isJson = rel.endsWith(".json");
  return new Response(buf, {
    status: 200,
    headers: { "content-type": isJson ? "application/json" : "image/webp" },
  });
}

test("public/catalogo/catalog.json indexa las 226 páginas en 10 categorías y verifica archivos WebP", async () => {
  const raw = await readFile("public/catalogo/catalog.json", "utf8");
  const catalog = JSON.parse(raw) as GeneratedCatalogFile;
  assert.equal(catalog.totalPages, 226);
  assert.equal(catalog.uniqueModels, 192);
  assert.equal(catalog.categories.length, 10);
  assert.ok(catalog.generatedImages >= 19);

  let verifiedFiles = 0;
  for (const product of catalog.products) {
    for (const variant of product.variants) {
      if (variant.imageStatus === "generated") {
        assert.ok(variant.imageFront?.startsWith(`/catalogo/${product.categoryId}/`));
        const bytes = await readFile(`public${variant.imageFront}`);
        assert.ok(bytes.byteLength > 500, `WebP vacío: ${variant.imageFront}`);
        verifiedFiles++;
      }
    }
  }
  assert.equal(verifiedFiles, catalog.generatedImages);
});

test("loadGeneratedCatalogStore agrupa variantes por modelo con marca, precio, tallas y WebP", async () => {
  const store = await loadGeneratedCatalogStore(localCatalogFetch);
  assert.ok(store);
  assert.ok(store.products.length >= 16);
  assert.equal(store.categories.length, 10);

  const multiColor = store.products.find((p) => (p.colorVariants?.length ?? 0) > 1);
  assert.ok(multiColor, "Debe agrupar variantes de color de un mismo modelo");
  assert.ok(multiColor.brand);
  assert.ok(multiColor.price !== null && multiColor.price > 0);
  assert.ok(multiColor.imageFront?.startsWith("/catalogo/"));
});

test("importGeneratedCatalog carga categorías, productos, variantes e imágenes al panel y omite existentes al repetir", async () => {
  const storage = new Map<string, string>();
  Object.assign(globalThis, {
    localStorage: {
      getItem: (k: string) => storage.get(k) ?? null,
      setItem: (k: string, v: string) => { storage.set(k, v); },
      removeItem: (k: string) => { storage.delete(k); },
    },
  });

  const api = createDemoApi();
  const fakeCompress = async (file: File) => ({
    thumb: new Blob([await file.arrayBuffer()], { type: "image/webp" }),
    medium: new Blob([await file.arrayBuffer()], { type: "image/webp" }),
    large: new Blob([await file.arrayBuffer()], { type: "image/webp" }),
    blur: null,
  });

  const first = await importGeneratedCatalog({
    api,
    compress: fakeCompress,
    fetcher: localCatalogFetch,
  });
  assert.equal(first.phase, "done");
  assert.equal(first.failed.length, 0);
  assert.ok(first.createdProducts >= 16);
  assert.ok(first.done >= 19);

  const second = await importGeneratedCatalog({
    api,
    compress: fakeCompress,
    skipExisting: true,
    fetcher: localCatalogFetch,
  });
  assert.equal(second.done, 0);
  assert.equal(second.skipped, first.done);
});
