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

/**
 * Rectángulo (en px de la muestra) que contiene el producto: lo que no es transparente ni casi blanco.
 * Devuelve null si no hay nada que recortar (o no se encontró contenido).
 */
export function findContentBox(data: Uint8ClampedArray, width: number, height: number): { x: number; y: number; w: number; h: number } | null {
  let minX = width, minY = height, maxX = -1, maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      if (data[i + 3] < 24) continue;
      if (data[i] >= 242 && data[i + 1] >= 242 && data[i + 2] >= 242) continue;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  if (maxX < 0) return null;
  const padX = Math.round(width * 0.03);
  const padY = Math.round(height * 0.03);
  const x = Math.max(0, minX - padX);
  const y = Math.max(0, minY - padY);
  const w = Math.min(width, maxX + padX + 1) - x;
  const h = Math.min(height, maxY + padY + 1) - y;
  if (w >= width * 0.9 && h >= height * 0.9) return null;
  if (w < width * 0.05 || h < height * 0.05) return null;
  return { x, y, w, h };
}

/** Quita los márgenes vacíos alrededor del producto para que se vea grande en el visor. */
function trimMargins(src: CanvasSource): CanvasSource {
  try {
    const probe = fitWithin(src.width, src.height, 360);
    const small = document.createElement("canvas");
    small.width = probe.width;
    small.height = probe.height;
    const sctx = small.getContext("2d", { willReadFrequently: true });
    if (!sctx) return src;
    sctx.drawImage(src.source, 0, 0, probe.width, probe.height);
    const box = findContentBox(sctx.getImageData(0, 0, probe.width, probe.height).data, probe.width, probe.height);
    if (!box) return src;
    const fx = src.width / probe.width;
    const fy = src.height / probe.height;
    const sx = Math.floor(box.x * fx), sy = Math.floor(box.y * fy);
    const sw = Math.min(src.width - sx, Math.ceil(box.w * fx)), sh = Math.min(src.height - sy, Math.ceil(box.h * fy));
    const out = document.createElement("canvas");
    out.width = sw;
    out.height = sh;
    const ctx = out.getContext("2d");
    if (!ctx) return src;
    ctx.drawImage(src.source, sx, sy, sw, sh, 0, 0, sw, sh);
    src.close();
    return { source: out, width: sw, height: sh, close: () => {} };
  } catch {
    return src;
  }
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
  let src = await decodeImageSource(file);
  try {
    if (slot !== "spec") src = trimMargins(src);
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
