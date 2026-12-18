import { ApiError, type AdminApi, type AdminProduct, type Gender, type Slot, type SlotFiles } from "../types";
import { guessFromName, parseImageName } from "./filenames";

/** Una foto y a dónde va. Cualquier nombre de archivo sirve: el producto, color y lado se pueden corregir antes de subir. */
export interface UploadRow { id: number; file: File; product: string; color: string; slot: Slot; auto: boolean }

export interface BulkOptions {
  categoryId: string | null;
  gender: Gender;
  /** false = los productos nuevos quedan como borrador hasta que se completen. */
  active: boolean;
  /** Omite las imágenes que el color ya tiene (permite retomar una carga cortada). */
  skipExisting: boolean;
  concurrency?: number;
}
export interface BulkFailure { name: string; message: string; row?: UploadRow }
export interface BulkProgress {
  phase: "preparing" | "uploading" | "done" | "cancelled";
  total: number;
  done: number;
  skipped: number;
  createdProducts: number;
  createdColors: number;
  failed: BulkFailure[];
  current: string[];
}

export const SLOT_ORDER: Slot[] = ["front", "back", "left", "right", "spec"];
const message = (e: unknown) => (e instanceof Error ? e.message : "Error inesperado");

export const isProductCode = (text: string) => /^QB-\d{1,8}$/i.test(text.trim());
const clean = (text: string) => text.trim().replace(/\s+/g, " ");
/** Dos textos que apuntan al mismo producto tienen la misma clave. */
export const productKey = (text: string) => (isProductCode(text) ? text.trim().toUpperCase() : clean(text).toLowerCase());
const colorKey = (text: string) => clean(text).toLowerCase();

/** Si el nombre sigue la convención CODIGO_color_lado se usa tal cual; si no, se deduce del nombre y se deja para revisar. */
export function planRows(files: File[]): UploadRow[] {
  return files.map((file, id) => {
    const parsed = parseImageName(file.name);
    if (parsed) return { id, file, product: parsed.code, color: parsed.color, slot: parsed.slot, auto: true };
    const guess = guessFromName(file.name);
    return { id, file, product: guess.product, color: guess.color, slot: guess.slot, auto: false };
  });
}

/** Ids de las filas que repiten producto + color + lado de otra anterior (solo la primera se sube). */
export function findDuplicates(rows: UploadRow[]): Set<number> {
  const seen = new Set<string>();
  const dupes = new Set<number>();
  for (const row of rows) {
    const key = `${productKey(row.product)}|${colorKey(row.color)}|${row.slot}`;
    if (seen.has(key)) dupes.add(row.id); else seen.add(key);
  }
  return dupes;
}

interface Task { row: UploadRow; colorId: number; label: string }

export async function runBulk(args: {
  api: AdminApi;
  rows: UploadRow[];
  options: BulkOptions;
  compress: (file: File, slot: Slot) => Promise<SlotFiles>;
  onProgress?: (progress: BulkProgress) => void;
  signal?: AbortSignal;
}): Promise<BulkProgress> {
  const { api, rows, options, compress, onProgress, signal } = args;
  const progress: BulkProgress = { phase: "preparing", total: 0, done: 0, skipped: 0, createdProducts: 0, createdColors: 0, failed: [], current: [] };
  const emit = () => onProgress?.({ ...progress, failed: [...progress.failed], current: [...progress.current] });
  emit();

  const dupes = findDuplicates(rows);
  const groups = new Map<string, { text: string; rows: UploadRow[] }>();
  for (const row of rows) {
    if (!clean(row.product)) { progress.failed.push({ name: row.file.name, message: "Falta el nombre del producto" }); continue; }
    if (dupes.has(row.id)) { progress.failed.push({ name: row.file.name, message: "Repetida: ya hay otra foto para el mismo producto, color y lado" }); continue; }
    const key = productKey(row.product);
    const group = groups.get(key);
    if (group) group.rows.push(row); else groups.set(key, { text: clean(row.product), rows: [row] });
  }

  async function resolveProduct(text: string): Promise<AdminProduct> {
    if (isProductCode(text)) {
      const code = text.trim().toUpperCase();
      try {
        return await api.getProduct(code);
      } catch (e) {
        if (!(e instanceof ApiError && e.status === 404)) throw e;
        progress.createdProducts++;
        return api.createProduct({ id: code, name: `Producto ${code}`, categoryId: options.categoryId, gender: options.gender, active: options.active });
      }
    }
    const found = (await api.listProducts({ q: text, pageSize: 20 })).items.find((item) => clean(item.name).toLowerCase() === text.toLowerCase());
    if (found) return api.getProduct(found.id);
    progress.createdProducts++;
    return api.createProduct({ name: text, categoryId: options.categoryId, gender: options.gender, active: options.active });
  }

  const tasks: Task[] = [];
  for (const group of groups.values()) {
    if (signal?.aborted) break;
    try {
      const product = await resolveProduct(group.text);
      for (const row of group.rows) {
        try {
          let color = product.colors.find((c) => colorKey(c.name) === colorKey(row.color || "Único"));
          if (!color) {
            color = await api.addColor(product.id, { name: clean(row.color) || "Único" });
            product.colors.push(color);
            progress.createdColors++;
          }
          if (options.skipExisting && color[row.slot]) { progress.skipped++; continue; }
          tasks.push({ row, colorId: color.id, label: `${product.id} · ${color.name} · ${row.slot}` });
        } catch (e) {
          progress.failed.push({ name: row.file.name, message: message(e), row });
        }
      }
    } catch (e) {
      for (const row of group.rows) progress.failed.push({ name: row.file.name, message: `No se pudo preparar «${group.text}»: ${message(e)}`, row });
    }
    emit();
  }

  progress.phase = "uploading";
  progress.total = tasks.length;
  emit();

  let next = 0;
  async function worker() {
    while (!signal?.aborted) {
      const task = tasks[next++];
      if (!task) return;
      progress.current.push(task.label);
      emit();
      try {
        await api.putImage(task.colorId, task.row.slot, await compress(task.row.file, task.row.slot));
        progress.done++;
      } catch (e) {
        progress.failed.push({ name: task.row.file.name, message: message(e), row: task.row });
      } finally {
        progress.current.splice(progress.current.indexOf(task.label), 1);
        emit();
      }
    }
  }
  await Promise.all(Array.from({ length: Math.max(1, Math.min(options.concurrency ?? 3, 6)) }, worker));

  progress.phase = signal?.aborted ? "cancelled" : "done";
  emit();
  return progress;
}
