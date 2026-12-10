import { ApiError, type AdminApi, type AdminProduct, type Gender, type Slot, type SlotFiles } from "../types";
import { groupUploads } from "./filenames";

export interface BulkOptions {
  categoryId: string | null;
  gender: Gender;
  /** false = los productos nuevos quedan como borrador hasta que se completen. */
  active: boolean;
  /** Omite las imágenes que el color ya tiene (permite retomar una carga cortada). */
  skipExisting: boolean;
  concurrency?: number;
}
export interface BulkFailure { name: string; message: string; file?: File }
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
interface Task { file: File; colorId: number; slot: Slot; label: string }

const SLOT_ORDER: Slot[] = ["front", "back", "spec"];
const message = (e: unknown) => (e instanceof Error ? e.message : "Error inesperado");

export async function runBulk(args: {
  api: AdminApi;
  files: File[];
  options: BulkOptions;
  compress: (file: File, slot: Slot) => Promise<SlotFiles>;
  onProgress?: (progress: BulkProgress) => void;
  signal?: AbortSignal;
}): Promise<BulkProgress> {
  const { api, files, options, compress, onProgress, signal } = args;
  const progress: BulkProgress = { phase: "preparing", total: 0, done: 0, skipped: 0, createdProducts: 0, createdColors: 0, failed: [], current: [] };
  const emit = () => onProgress?.({ ...progress, failed: [...progress.failed], current: [...progress.current] });
  emit();

  const { groups, rejected, duplicates } = groupUploads(files.map((f) => f.name));
  for (const i of rejected) progress.failed.push({ name: files[i].name, message: "Nombre no válido. Usa CODIGO_color_frente.jpg, CODIGO_color_espalda.jpg o CODIGO_color_ficha.jpg" });
  for (const i of duplicates) progress.failed.push({ name: files[i].name, message: "Repetida: ya hay otra imagen para el mismo producto, color y lado" });

  const tasks: Task[] = [];
  for (const group of groups.values()) {
    if (signal?.aborted) break;
    const groupFiles = [...group.colors.values()].flatMap((slots) => SLOT_ORDER.map((s) => slots[s]).filter((i): i is number => i !== undefined));
    try {
      let product: AdminProduct;
      try {
        product = await api.getProduct(group.code);
      } catch (e) {
        if (!(e instanceof ApiError && e.status === 404)) throw e;
        product = await api.createProduct({ id: group.code, name: `Producto ${group.code}`, categoryId: options.categoryId, gender: options.gender, active: options.active });
        progress.createdProducts++;
      }
      for (const [colorName, slots] of group.colors) {
        let color = product.colors.find((c) => c.name.toLowerCase() === colorName.toLowerCase());
        if (!color) {
          color = await api.addColor(product.id, { name: colorName });
          product.colors.push(color);
          progress.createdColors++;
        }
        for (const slot of SLOT_ORDER) {
          const index = slots[slot];
          if (index === undefined) continue;
          if (options.skipExisting && color[slot]) { progress.skipped++; continue; }
          tasks.push({ file: files[index], colorId: color.id, slot, label: `${group.code} · ${colorName} · ${slot}` });
        }
      }
    } catch (e) {
      for (const i of groupFiles) progress.failed.push({ name: files[i].name, message: `No se pudo preparar ${group.code}: ${message(e)}`, file: files[i] });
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
        await api.putImage(task.colorId, task.slot, await compress(task.file, task.slot));
        progress.done++;
      } catch (e) {
        progress.failed.push({ name: task.file.name, message: message(e), file: task.file });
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
