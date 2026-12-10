import assert from "node:assert/strict";
import { test } from "node:test";
import { groupUploads, parseImageName } from "../../src/features/admin/lib/filenames.ts";
import { fitWithin, formatBytes } from "../../src/features/admin/lib/imageCompress.ts";

test("nombres de archivo: código, color y lado", () => {
  assert.deepEqual(parseImageName("QB-0123_azul_frente.jpg"), { code: "QB-0123", color: "Azul", slot: "front" });
  assert.deepEqual(parseImageName("qb-0123_azul marino_Espalda.PNG"), { code: "QB-0123", color: "Azul marino", slot: "back" });
  assert.deepEqual(parseImageName("C:\\fotos\\QB-7_gris_ficha técnica.webp"), { code: "QB-7", color: "Gris", slot: "spec" });
  assert.deepEqual(parseImageName("QB-0123_atrás.jpg"), { code: "QB-0123", color: "Único", slot: "back" });
  assert.equal(parseImageName("foto1.jpg"), null);
  assert.equal(parseImageName("QB-0123_azul_lateral.jpg"), null);
  assert.equal(parseImageName("QB 0123_azul_frente.jpg"), null);
});

test("agrupar: por producto y color, con rechazados y duplicados", () => {
  const names = ["QB-1_azul_frente.jpg", "QB-1_azul_espalda.jpg", "QB-1_gris_frente.jpg", "QB-1_azul_frente.png", "foto.jpg", "QB-2_ficha.jpg"];
  const { groups, rejected, duplicates } = groupUploads(names);
  assert.deepEqual(rejected, [4]);
  assert.deepEqual(duplicates, [3]);
  assert.equal(groups.size, 2);
  assert.deepEqual(groups.get("QB-1")!.colors.get("Azul"), { front: 0, back: 1 });
  assert.deepEqual(groups.get("QB-2")!.colors.get("Único"), { spec: 5 });
});

test("tamaños: conserva proporción y nunca agranda", () => {
  assert.deepEqual(fitWithin(4000, 2000, 1600), { width: 1600, height: 800 });
  assert.deepEqual(fitWithin(1000, 3000, 900), { width: 300, height: 900 });
  assert.deepEqual(fitWithin(500, 400, 1600), { width: 500, height: 400 });
  assert.deepEqual(fitWithin(1, 5000, 400), { width: 1, height: 400 });
  assert.equal(formatBytes(950), "950 B");
  assert.equal(formatBytes(84_500), "85 KB");
  assert.equal(formatBytes(2_400_000), "2.4 MB");
});
