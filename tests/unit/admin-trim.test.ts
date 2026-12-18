import assert from "node:assert/strict";
import test from "node:test";
import { findContentBox } from "@/features/admin/lib/imageCompress";

function canvas(w: number, h: number, paint: (x: number, y: number) => [number, number, number, number]) {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data.set(paint(x, y), (y * w + x) * 4);
  return data;
}

test("recorta el margen transparente alrededor del producto", () => {
  const data = canvas(100, 100, (x, y) => (x >= 40 && x < 60 && y >= 30 && y < 70 ? [10, 20, 90, 255] : [0, 0, 0, 0]));
  const box = findContentBox(data, 100, 100);
  assert.ok(box);
  assert.ok(box.x <= 40 && box.x + box.w >= 60 && box.w < 40);
  assert.ok(box.y <= 30 && box.y + box.h >= 70 && box.h < 60);
});

test("recorta fondo blanco", () => {
  const data = canvas(100, 100, (x, y) => (x >= 10 && x < 30 && y >= 10 && y < 30 ? [200, 50, 50, 255] : [255, 255, 255, 255]));
  const box = findContentBox(data, 100, 100);
  assert.ok(box && box.w < 40 && box.h < 40);
});

test("no recorta si el producto ya llena la imagen ni si está vacía", () => {
  assert.equal(findContentBox(canvas(50, 50, () => [20, 20, 20, 255]), 50, 50), null);
  assert.equal(findContentBox(canvas(50, 50, () => [0, 0, 0, 0]), 50, 50), null);
});
