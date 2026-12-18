import type { Slot, SlotFiles } from "../types";

/** Lado mayor máximo (px) y calidad por tamaño. La ficha lleva texto, así que conserva más resolución. */
export const PLAN = {
  front: { thumb: 400, medium: 900, large: 1600, quality: 0.82 },
  back: { thumb: 400, medium: 900, large: 1600, quality: 0.82 },
  left: { thumb: 400, medium: 900, large: 1600, quality: 0.82 },
  right: { thumb: 400, medium: 900, large: 1600, quality: 0.82 },
  spec: { medium: 900, large: 2000, quality: 0.86 },
} as const;
/** Mismos topes que valida el servidor. */
export const MAX_BYTES = { thumb: 200_000, medium: 900_000, large: 3_000_000 } as const;
export const MAX_QR_BYTES = 950_000;
export const MAX_SOURCE_BYTES = 30_000_000;
const IMAGE_EXT = /\.(jpe?g|jpe|jfif|png|webp|avif|gif|bmp|svg|tiff?|heic|heif|ico)$/i;

export function fitWithin(width: number, height: number, maxSide: number) {
  const scale = Math.min(1, maxSide / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

export function isImageFile(file: File): boolean {
  const mime = file.type.toLowerCase();
  return (mime.startsWith("image/") || IMAGE_EXT.test(file.name)) && file.size > 0 && file.size <= MAX_SOURCE_BYTES;
}

interface CanvasSource {
  source: CanvasImageSource;
  width: number;
  height: number;
  close: () => void;
}

async function decodeImageSource(file: File): Promise<CanvasSource> {
  if (typeof createImageBitmap === "function") {
    for (const opts of [{ imageOrientation: "from-image" as const }, undefined]) {
      try {
        const bitmap = opts ? await createImageBitmap(file, opts) : await createImageBitmap(file);
        if (bitmap.width > 0 && bitmap.height > 0) {
          return { source: bitmap, width: bitmap.width, height: bitmap.height, close: () => bitmap.close() };
        }
        bitmap.close();
      } catch {
        // continúa con decodificación mediante HTMLImageElement
      }
    }
  }

  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const width = img.naturalWidth || 1200;
      const height = img.naturalHeight || 1200;
      resolve({ source: img, width, height, close: () => URL.revokeObjectURL(url) });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Tu navegador no pudo abrir este archivo de imagen."));
    };
    img.src = url;
  });
}

function toBlob(canvas: HTMLCanvasElement, mime: "image/webp" | "image/png", quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob || blob.type !== mime) reject(new Error(`Tu navegador no puede convertir a ${mime === "image/webp" ? "WebP" : "PNG"}.`));
      else resolve(blob);
    }, mime, quality);
  });
}

function draw(src: CanvasSource, maxSide: number): HTMLCanvasElement {
  const { width, height } = fitWithin(src.width, src.height, maxSide);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No se pudo procesar la imagen");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(src.source, 0, 0, width, height);
  return canvas;
}

async function encodeUnder(src: CanvasSource, maxSide: number, quality: number, maxBytes: number): Promise<Blob> {
  const canvas = draw(src, maxSide);
  for (let q = quality; q >= 0.4; q -= 0.08) {
    const blob = await toBlob(canvas, "image/webp", q);
    if (blob.size <= maxBytes) return blob;
  }
  throw new Error("La imagen es demasiado compleja para comprimirla. Prueba con una de menor resolución.");
}

function tinyPlaceholder(src: CanvasSource): string | null {
  const canvas = draw(src, 12);
  for (const [type, q] of [["image/webp", 0.4], ["image/jpeg", 0.3]] as const) {
    const url = canvas.toDataURL(type, q);
    if (url.startsWith(`data:${type}`) && url.length <= 600) return url;
  }
  return null;
}

/** Convierte cualquier imagen admitida por el navegador a WebP (thumb, medium y large). */
export async function makeSlotFiles(file: File, slot: Slot): Promise<SlotFiles> {
  if (!isImageFile(file)) throw new Error("Elige una imagen válida de menos de 30 MB.");
  const src = await decodeImageSource(file);
  try {
    const plan = PLAN[slot];
    const large = await encodeUnder(src, plan.large, plan.quality, MAX_BYTES.large);
    const medium = await encodeUnder(src, plan.medium, plan.quality, MAX_BYTES.medium);
    if (slot === "spec") return { medium, large, blur: null };
    const thumb = await encodeUnder(src, PLAN.front.thumb, plan.quality, MAX_BYTES.thumb);
    return { thumb, medium, large, blur: slot === "front" ? tinyPlaceholder(src) : null };
  } finally {
    src.close();
  }
}

/** Convierte cualquier formato de QR (JPG, PNG, AVIF, BMP, SVG, etc.) a WebP optimizado bajo 1 MB. */
export async function convertQrToWebp(file: File): Promise<File> {
  if (!isImageFile(file)) throw new Error("Elige una imagen válida para el QR de Yape.");
  const lower = file.type.toLowerCase();
  if ((lower === "image/png" || lower === "image/webp") && file.size <= MAX_QR_BYTES) {
    return file;
  }
  const src = await decodeImageSource(file);
  try {
    const canvas = draw(src, 1200);
    try {
      for (let q = 0.9; q >= 0.45; q -= 0.1) {
        const blob = await toBlob(canvas, "image/webp", q);
        if (blob.size <= MAX_QR_BYTES) return new File([blob], "yape-qr.webp", { type: "image/webp" });
      }
    } catch {
      // Fallback a PNG si WebP fallara
    }
    const pngBlob = await toBlob(canvas, "image/png");
    if (pngBlob.size <= MAX_QR_BYTES) return new File([pngBlob], "yape-qr.png", { type: "image/png" });
    throw new Error("El QR supera 1 MB incluso al optimizarse. Usa una captura más ligera.");
  } finally {
    src.close();
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1000) return `${bytes} B`;
  if (bytes < 1_000_000) return `${Math.round(bytes / 1000)} KB`;
  return `${(bytes / 1_000_000).toFixed(1)} MB`;
}
