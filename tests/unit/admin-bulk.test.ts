import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import type { AdminApi, Slot, SlotFiles } from "../../src/features/admin/types.ts";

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
let runBulk: typeof import("../../src/features/admin/lib/bulk").runBulk;
beforeEach(async () => {
  g.localStorage = memoryStorage();
  g.sessionStorage = memoryStorage();
  const { createDemoApi } = await import("../../src/features/admin/api/demo");
  runBulk = (await import("../../src/features/admin/lib/bulk")).runBulk;
  api = createDemoApi();
});

test("crea productos y colores, y sube cada imagen a su lado", async () => {
  const files = ["QB-0100_azul_frente.jpg", "QB-0100_azul_espalda.jpg", "QB-0100_azul_ficha.jpg", "QB-0100_gris_frente.jpg", "QB-0101_frente.png"].map(file);
  const result = await runBulk({ api, files, compress: fakeCompress, options: defaults });
  assert.equal(result.phase, "done");
  assert.equal(result.done, 5);
  assert.equal(result.createdProducts, 2);
  assert.equal(result.createdColors, 3);
  assert.equal(result.failed.length, 0);

  const p = await api.getProduct("QB-0100");
  assert.equal(p.active, false);
  assert.equal(p.category, "chaquetas");
  assert.equal(p.gender, "mujer");
  const azul = p.colors.find((c) => c.name === "Azul")!;
  assert.ok(azul.front && azul.back && azul.spec);
  assert.ok(p.colors.find((c) => c.name === "Gris")!.front);
  assert.equal((await api.getProduct("QB-0101")).colors[0].name, "Único");
});

test("nombres inválidos y repetidas se informan sin detener la carga", async () => {
  const files = ["QB-1_azul_frente.jpg", "foto.jpg", "QB-1_azul_frente.png", "QB-1_azul_lateral.jpg"].map(file);
  const result = await runBulk({ api, files, compress: fakeCompress, options: defaults });
  assert.equal(result.done, 1);
  assert.equal(result.failed.length, 3);
  assert.ok(result.failed.some((f) => /Repetida/.test(f.message)));
  assert.ok(result.failed.every((f) => !f.file));
});

test("retomar: omite lo ya subido y completa lo que falta", async () => {
  const files = ["QB-0200_rojo_frente.jpg", "QB-0200_rojo_espalda.jpg"].map(file);
  let calls = 0;
  const flaky: typeof fakeCompress = async (f, slot) => { if (f.name.includes("espalda") && calls++ === 0) throw new Error("Memoria insuficiente"); return fakeCompress(f, slot); };
  const first = await runBulk({ api, files, compress: flaky, options: defaults });
  assert.equal(first.done, 1);
  assert.equal(first.failed.length, 1);
  assert.equal(first.failed[0].message, "Memoria insuficiente");

  const retry = await runBulk({ api, files: first.failed.map((f) => f.file!), compress: flaky, options: defaults });
  assert.equal(retry.done, 1);
  assert.equal(retry.failed.length, 0);

  const again = await runBulk({ api, files, compress: fakeCompress, options: defaults });
  assert.equal(again.skipped, 2);
  assert.equal(again.done, 0);
  const p = await api.getProduct("QB-0200");
  assert.ok(p.colors[0].front && p.colors[0].back);
});

test("sin 'omitir existentes' se reemplazan las imágenes", async () => {
  const files = [file("QB-0300_frente.jpg")];
  await runBulk({ api, files, compress: fakeCompress, options: defaults });
  const before = (await api.getProduct("QB-0300")).colors[0].front;
  await runBulk({ api, files, compress: fakeCompress, options: { ...defaults, skipExisting: false } });
  assert.notEqual((await api.getProduct("QB-0300")).colors[0].front, before);
});

test("cancelar detiene la carga", async () => {
  const files = Array.from({ length: 12 }, (_, i) => file(`QB-04${String(i).padStart(2, "0")}_frente.jpg`));
  const controller = new AbortController();
  let n = 0;
  const slow: typeof fakeCompress = async (f, s) => { if (++n === 3) controller.abort(); return fakeCompress(f, s); };
  const result = await runBulk({ api, files, compress: slow, options: { ...defaults, concurrency: 1 }, signal: controller.signal });
  assert.equal(result.phase, "cancelled");
  assert.ok(result.done < 12 && result.done >= 3);
});

test("500 imágenes: 3 en paralelo, todas quedan asignadas", async () => {
  const files: File[] = [];
  for (let i = 1; i <= 250; i++) for (const lado of ["frente", "espalda"]) files.push(file(`QB-${String(1000 + i)}_negro_${lado}.jpg`));
  let active = 0, peak = 0;
  const tracked: typeof fakeCompress = async (f, s) => { peak = Math.max(peak, ++active); await new Promise((r) => setTimeout(r, 0)); active--; return fakeCompress(f, s); };
  const result = await runBulk({ api, files, compress: tracked, options: defaults });
  assert.equal(result.done, 500);
  assert.equal(result.createdProducts, 250);
  assert.ok(peak <= 3 && peak >= 2, `paralelismo ${peak}`);
  assert.equal((await api.listProducts({ status: "draft", pageSize: 100 })).total, 250);
});
