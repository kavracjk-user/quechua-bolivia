import type { Slot, SlotFiles } from "../types";

/** Lado mayor máximo (px) y calidad por tamaño. La ficha lleva texto, así que conserva más resolución. */
export const PLAN = {
  front: { thumb: 400, medium: 900, large: 1600, quality: 0.82 },
  back: { thumb: 400, medium: 900, large: 1600, quality: 0.82 },
  spec: { medium: 900, large: 2000, quality: 0.86 },
} as const;
/** Mismos topes que valida el servidor. */
export const MAX_BYTES = { thumb: 200_000, medium: 900_000, large: 3_000_000 } as const;
export const MAX_SOURCE_BYTES = 30_000_000;

export function fitWithin(width: number, height: number, maxSide: number) {
  const scale = Math.min(1, maxSide / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

export function isImageFile(file: File): boolean {
  return file.type.startsWith("image/") && file.size > 0 && file.size <= MAX_SOURCE_BYTES;
}

function toBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob || blob.type !== "image/webp") reject(new Error("Tu navegador no puede convertir a WebP. Usa Chrome, Edge o Firefox actualizado."));
      else resolve(blob);
    }, "image/webp", quality);
  });
}

function draw(bitmap: ImageBitmap, maxSide: number): HTMLCanvasElement {
  const { width, height } = fitWithin(bitmap.width, bitmap.height, maxSide);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No se pudo procesar la imagen");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, 0, 0, width, height);
  return canvas;
}

async function encodeUnder(bitmap: ImageBitmap, maxSide: number, quality: number, maxBytes: number): Promise<Blob> {
  const canvas = draw(bitmap, maxSide);
  for (let q = quality; q >= 0.4; q -= 0.08) {
    const blob = await toBlob(canvas, q);
    if (blob.size <= maxBytes) return blob;
  }
  throw new Error("La imagen es demasiado compleja para comprimirla. Prueba con una de menor resolución.");
}

function tinyPlaceholder(bitmap: ImageBitmap): string | null {
  const canvas = draw(bitmap, 12);
  for (const [type, q] of [["image/webp", 0.4], ["image/jpeg", 0.3]] as const) {
    const url = canvas.toDataURL(type, q);
    if (url.startsWith(`data:${type}`) && url.length <= 600) return url;
  }
  return null;
}

/** Convierte la foto original en los tamaños WebP que espera el servidor. */
export async function makeSlotFiles(file: File, slot: Slot): Promise<SlotFiles> {
  if (!isImageFile(file)) throw new Error("Elige una imagen (JPG, PNG o WebP) de menos de 30 MB.");
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error("No se pudo leer la imagen. ¿Está dañada?");
  }
  try {
    const plan = PLAN[slot];
    const large = await encodeUnder(bitmap, plan.large, plan.quality, MAX_BYTES.large);
    const medium = await encodeUnder(bitmap, plan.medium, plan.quality, MAX_BYTES.medium);
    if (slot === "spec") return { medium, large, blur: null };
    const thumb = await encodeUnder(bitmap, PLAN.front.thumb, plan.quality, MAX_BYTES.thumb);
    return { thumb, medium, large, blur: slot === "front" ? tinyPlaceholder(bitmap) : null };
  } finally {
    bitmap.close();
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1000) return `${bytes} B`;
  if (bytes < 1_000_000) return `${Math.round(bytes / 1000)} KB`;
  return `${(bytes / 1_000_000).toFixed(1)} MB`;
}
