import type { GeneratedCatalogFile } from "@/features/catalog/services/remote";
import { ApiError, type AdminApi, type AdminProduct, type Slot, type SlotFiles } from "../types";
import type { BulkProgress } from "./bulk";

const errText = (e: unknown) => (e instanceof Error ? e.message : "Error inesperado");

export async function fetchGeneratedCatalogSummary(fetcher: typeof fetch = fetch): Promise<GeneratedCatalogFile | null> {
  try {
    const res = await fetcher("/catalogo/catalog.json");
    if (!res.ok) return null;
    return (await res.json()) as GeneratedCatalogFile;
  } catch {
    return null;
  }
}

export async function importGeneratedCatalog(args: {
  api: AdminApi;
  compress: (file: File, slot: Slot) => Promise<SlotFiles>;
  skipExisting?: boolean;
  onProgress?: (progress: BulkProgress) => void;
  signal?: AbortSignal;
  fetcher?: typeof fetch;
}): Promise<BulkProgress> {
  const { api, compress, skipExisting = true, onProgress, signal, fetcher = fetch } = args;
  const progress: BulkProgress = {
    phase: "preparing",
    total: 0,
    done: 0,
    skipped: 0,
    createdProducts: 0,
    createdColors: 0,
    failed: [],
    current: [],
  };
  const emit = () => onProgress?.({ ...progress, failed: [...progress.failed], current: [...progress.current] });
  emit();

  const catalog = await fetchGeneratedCatalogSummary(fetcher);
  if (!catalog) {
    progress.phase = "done";
    progress.failed.push({ name: "catalog.json", message: "No se pudo leer /catalogo/catalog.json" });
    emit();
    return progress;
  }

  const readyProducts = catalog.products.filter((p) => p.variants.some((v) => v.imageStatus === "generated" && v.imageFront));
  const existingCats = await api.listCategories();
  const catMap = new Map<string, string>();
  for (const c of existingCats) {
    catMap.set(c.id, c.id);
    catMap.set(c.name.toLowerCase(), c.id);
  }

  for (const cat of catalog.categories) {
    if (cat.generatedImages === 0) continue;
    if (!catMap.has(cat.id) && !catMap.has(cat.name.toLowerCase())) {
      try {
        const created = await api.createCategory(cat.name);
        catMap.set(cat.id, created.id);
        catMap.set(cat.name.toLowerCase(), created.id);
      } catch {
        const refreshed = await api.listCategories();
        const found = refreshed.find((c) => c.id === cat.id || c.name.toLowerCase() === cat.name.toLowerCase());
        if (found) catMap.set(cat.id, found.id);
      }
    } else if (!catMap.has(cat.id)) {
      const mapped = catMap.get(cat.name.toLowerCase());
      if (mapped) catMap.set(cat.id, mapped);
    }
  }

  interface UploadTask {
    colorId: number;
    imageUrl: string;
    fileName: string;
    label: string;
  }
  const tasks: UploadTask[] = [];

  for (const item of readyProducts) {
    if (signal?.aborted) break;
    const categoryId = catMap.get(item.categoryId) ?? null;
    const fullDescription = item.brand
      ? `${item.brand} · ${item.description}`.trim()
      : item.description;

    try {
      let product: AdminProduct;
      try {
        product = await api.getProduct(item.id);
        product = await api.updateProduct(item.id, {
          name: item.name,
          description: fullDescription,
          categoryId,
          gender: item.gender,
          price: item.price,
          priceOriginal: item.priceOriginal,
          active: true,
        });
      } catch (e) {
        if (!(e instanceof ApiError && e.status === 404)) throw e;
        product = await api.createProduct({
          id: item.id,
          name: item.name,
          description: fullDescription,
          categoryId,
          gender: item.gender,
          price: item.price,
          priceOriginal: item.priceOriginal,
          active: true,
          featured: true,
        });
        progress.createdProducts++;
      }

      for (const variant of item.variants) {
        if (variant.imageStatus !== "generated" || !variant.imageFront) continue;
        let color = product.colors.find((c) => c.name.toLowerCase() === variant.colorName.toLowerCase());
        const sizesCsv = variant.sizes.join(", ");
        if (!color) {
          color = await api.addColor(product.id, {
            name: variant.colorName,
            hex: variant.colorHex,
            sizes: sizesCsv,
          });
          product.colors.push(color);
          progress.createdColors++;
        } else {
          color = await api.updateColor(color.id, {
            hex: variant.colorHex,
            sizes: sizesCsv,
          });
        }
        if (skipExisting && color.front) {
          progress.skipped++;
          continue;
        }
        const fileName = variant.imageFront.split("/").pop() ?? `${item.id}_frente.webp`;
        tasks.push({
          colorId: color.id,
          imageUrl: variant.imageFront,
          fileName,
          label: `${item.id} · ${variant.colorName}`,
        });
      }
    } catch (e) {
      progress.failed.push({ name: item.id, message: errText(e) });
    }
    emit();
  }

  progress.phase = "uploading";
  progress.total = tasks.length;
  emit();

  let cursor = 0;
  async function worker() {
    while (!signal?.aborted) {
      const task = tasks[cursor++];
      if (!task) return;
      progress.current.push(task.label);
      emit();
      try {
        const res = await fetcher(task.imageUrl);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const blob = await res.blob();
        const file = new File([blob], task.fileName, { type: blob.type || "image/webp" });
        const compressed = await compress(file, "front");
        await api.putImage(task.colorId, "front", compressed);
        progress.done++;
      } catch (e) {
        progress.failed.push({ name: task.fileName, message: errText(e) });
      } finally {
        progress.current = progress.current.filter((l) => l !== task.label);
        emit();
      }
    }
  }

  await Promise.all([worker(), worker(), worker()]);
  progress.phase = signal?.aborted ? "cancelled" : "done";
  emit();
  return progress;
}
