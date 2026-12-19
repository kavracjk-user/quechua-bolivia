import { test } from "node:test";
import assert from "node:assert/strict";
import { isImageFile } from "../../src/features/admin/lib/imageCompress";
import { matchesCatalogSearch, productToSearchable } from "../../src/features/catalog/lib/search";
import { products as baseProducts } from "../../src/data/products";
import { getCategoryName } from "../../src/data/categories";

test("matchesCatalogSearch detecta tipos de prenda, sinónimos, plurales y marcas", () => {
  const jacket = productToSearchable(baseProducts[0], getCategoryName(baseProducts[0].categoryId));
  assert.equal(matchesCatalogSearch(jacket, "casaca azul"), true);
  assert.equal(matchesCatalogSearch(jacket, "chaquetas"), true);
  assert.equal(matchesCatalogSearch(jacket, "pantalones"), false);

  const pouch = {
    id: "QCH-052",
    name: "Riñonera discreta viaje senderismo",
    brand: "Forclaz",
    categoryLabel: "Mochilas",
    description: "Organizador compacto antirrobo RFID",
    colorNames: ["Beige"],
  };
  assert.equal(matchesCatalogSearch(pouch, "banano forclaz"), true);
  assert.equal(matchesCatalogSearch(pouch, "QCH-052 beige"), true);
  assert.equal(matchesCatalogSearch(pouch, "sandalia"), false);
});

test("isImageFile acepta formatos variados de imagen incluso sin tipo MIME explícito", () => {
  for (const [name, type] of [
    ["foto.jpg", "image/jpeg"],
    ["qr.png", "image/png"],
    ["moderno.avif", ""],
    ["vector.svg", "image/svg+xml"],
    ["movil.HEIC", ""],
    ["captura.bmp", "image/bmp"],
  ]) {
    const file = new File([new Uint8Array([1, 2, 3, 4])], name, { type });
    assert.equal(isImageFile(file), true, `Debe aceptar ${name} (${type})`);
  }
  const bad = new File([new Uint8Array([1, 2])], "documento.pdf", { type: "application/pdf" });
  assert.equal(isImageFile(bad), false);
});
