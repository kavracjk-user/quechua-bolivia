import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import type { AdminApi, Slot, SlotFiles } from "../../src/features/admin/types.ts";
import { guessFromName } from "../../src/features/admin/lib/filenames.ts";

function memoryStorage() {
  const map = new Map<string, string>();
  return { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v), removeItem: (k: string) => void map.delete(k) };
}
const g = globalThis as unknown as Record<string, unknown>;
const webp = () => new Blob([new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50, 1, 2])], { type: "image/webp" });
const fakeCompress = async (_file: File, slot: Slot): Promise<SlotFiles> => (slot === "spec" ? { medium: webp(), large: webp(), blur: null } : { thumb: webp(), medium: webp(), large: webp(), blur: null });
const file = (name: string) => new File([new Uint8Array(10)], name, { type: "image/jpeg" });
const defaults = { categoryId: "chaquetas", gender: "mujer" as const, active: false, skipExisting: true };

let api: AdminApi;
let lib: typeof import("../../src/features/admin/lib/bulk");
beforeEach(async () => {
  g.localStorage = memoryStorage();
  g.sessionStorage = memoryStorage();
  const { createDemoApi } = await import("../../src/features/admin/api/demo");
  lib = await import("../../src/features/admin/lib/bulk");
  api = createDemoApi();
});
const run = (names: string[], options = defaults, compress = fakeCompress, extra: Partial<Parameters<typeof lib.runBulk>[0]> = {}) =>
  lib.runBulk({ api, rows: lib.planRows(names.map(file)), compress, options, ...extra });

test("nombres libres: cualquier nombre sirve, sin formato obligatorio", () => {
  assert.deepEqual(guessFromName("12031foro.jpg"), { product: "12031foro", color: "Único", slot: "front" });
  assert.deepEqual(guessFromName("chaqueta azul atras.jpg"), { product: "chaqueta azul", color: "Único", slot: "back" });
  assert.equal(guessFromName("IMG_2041_lateral_izquierdo.jpeg").slot, "left");
  assert.equal(guessFromName("IMG_2041_lateral_izquierdo.jpeg").product, "IMG 2041");
  assert.equal(guessFromName("zapato-derecha.png").slot, "right");
  assert.equal(guessFromName("zapato ficha tecnica.png").slot, "spec");
  assert.equal(guessFromName("DSC0001.JPG").product, "DSC0001");
  const rows = lib.planRows(["QB-0100_azul_frente.jpg", "12031foro.jpg"].map(file));
  assert.equal(rows[0].auto, true);
  assert.equal(rows[1].auto, false);
});

test("sube fotos con nombres libres y las agrupa por producto", async () => {
  const result = await run(["12031foro.jpg", "12031foro atras.jpg", "12031foro izquierdo.jpg", "12031foro derecho.jpg", "otra cosa.jpg"]);
  assert.equal(result.phase, "done");
  assert.equal(result.done, 5);
  assert.equal(result.createdProducts, 2);
  assert.equal(result.failed.length, 0);
  const list = await api.listProducts({ q: "12031foro", pageSize: 10 });
  assert.equal(list.total, 1);
  const p = await api.getProduct(list.items[0].id);
  assert.equal(p.name, "12031foro");
  assert.equal(p.active, false);
  const c = p.colors[0];
  assert.ok(c.front && c.back && c.left && c.right);
  assert.equal(c.spec, null);
});

test("crea productos y colores con la convención CODIGO_color_lado", async () => {
  const result = await run(["QB-0100_azul_frente.jpg", "QB-0100_azul_espalda.jpg", "QB-0100_azul_ficha.jpg", "QB-0100_gris_frente.jpg", "QB-0101_frente.png"]);
  assert.equal(result.done, 5);
  assert.equal(result.createdProducts, 2);
  assert.equal(result.createdColors, 3);
  const p = await api.getProduct("QB-0100");
  assert.equal(p.category, "chaquetas");
  assert.equal(p.gender, "mujer");
  const azul = p.colors.find((c) => c.name === "Azul")!;
  assert.ok(azul.front && azul.back && azul.spec);
  assert.equal((await api.getProduct("QB-0101")).colors[0].name, "Único");
});

test("se puede corregir a dónde va cada foto antes de subir y agregar a un producto existente", async () => {
  await run(["QB-0300_frente.jpg"]);
  const rows = lib.planRows(["IMG_1.jpg", "IMG_2.jpg"].map(file));
  rows[0].product = "qb-0300"; rows[0].slot = "left"; rows[0].color = "único";
  rows[1].product = "Zapato nuevo"; rows[1].slot = "right"; rows[1].color = "Café";
  const result = await lib.runBulk({ api, rows, compress: fakeCompress, options: defaults });
  assert.equal(result.done, 2);
  assert.ok((await api.getProduct("QB-0300")).colors[0].left);
  assert.equal((await api.getProduct("QB-0300")).colors.length, 1);
  const created = (await api.listProducts({ q: "Zapato nuevo", pageSize: 5 })).items[0];
  assert.equal(created.colors[0].name, "Café");
  // volver a subir con el mismo nombre usa el producto existente (no duplica)
  const again = await lib.runBulk({ api, rows: [{ ...rows[1], id: 9 }], compress: fakeCompress, options: { ...defaults, skipExisting: false } });
  assert.equal(again.createdProducts, 0);
  assert.equal((await api.listProducts({ q: "Zapato nuevo", pageSize: 5 })).total, 1);
});

test("repetidas y filas sin producto se informan sin detener la carga", async () => {
  const rows = lib.planRows(["producto uno.jpg", "producto uno.png"].map(file));
  rows.push({ id: 5, file: file("b.jpg"), product: "  ", color: "Único", slot: "front", auto: false });
  const result = await lib.runBulk({ api, rows, compress: fakeCompress, options: defaults });
  assert.equal(result.done, 1);
  assert.equal(result.failed.length, 2);
  assert.ok(result.failed.some((f) => /Repetida/.test(f.message)));
  assert.ok(result.failed.some((f) => /Falta el nombre/.test(f.message)));
});

test("retomar: reintenta solo las que fallaron y omite lo ya subido", async () => {
  const names = ["QB-0200_rojo_frente.jpg", "QB-0200_rojo_espalda.jpg"];
  let calls = 0;
  const flaky: typeof fakeCompress = async (f, slot) => { if (f.name.includes("espalda") && calls++ === 0) throw new Error("Memoria insuficiente"); return fakeCompress(f, slot); };
  const first = await run(names, defaults, flaky);
  assert.equal(first.done, 1);
  assert.equal(first.failed[0].message, "Memoria insuficiente");
  const retry = await lib.runBulk({ api, rows: first.failed.map((f) => f.row!), compress: flaky, options: defaults });
  assert.equal(retry.done, 1);
  const again = await run(names);
  assert.equal(again.skipped, 2);
  assert.equal(again.done, 0);
});

test("cancelar detiene la carga", async () => {
  const names = Array.from({ length: 12 }, (_, i) => `QB-04${String(i).padStart(2, "0")}_frente.jpg`);
  const controller = new AbortController();
  let n = 0;
  const slow: typeof fakeCompress = async (f, s) => { if (++n === 3) controller.abort(); return fakeCompress(f, s); };
  const result = await run(names, { ...defaults, concurrency: 1 } as typeof defaults, slow, { signal: controller.signal });
  assert.equal(result.phase, "cancelled");
  assert.ok(result.done < 12 && result.done >= 3);
});

test("500 imágenes: 3 en paralelo, todas quedan asignadas", async () => {
  const names: string[] = [];
  for (let i = 1; i <= 250; i++) for (const lado of ["frente", "espalda"]) names.push(`QB-${String(1000 + i)}_negro_${lado}.jpg`);
  let active = 0, peak = 0;
  const tracked: typeof fakeCompress = async (f, s) => { peak = Math.max(peak, ++active); await new Promise((r) => setTimeout(r, 0)); active--; return fakeCompress(f, s); };
  const result = await run(names, defaults, tracked);
  assert.equal(result.done, 500);
  assert.equal(result.createdProducts, 250);
  assert.ok(peak <= 3 && peak >= 2, `paralelismo ${peak}`);
  assert.equal((await api.listProducts({ status: "draft", pageSize: 100 })).total, 250);
});
