import { HttpError } from "./http.ts";
import type { Env } from "./types.ts";

export const SLOTS = ["front", "back", "left", "right", "spec"] as const;
export type Slot = (typeof SLOTS)[number];
export type Size = "thumb" | "medium" | "large";

/** Tamaños que el navegador debe enviar por cada tipo de imagen. */
export const SLOT_SIZES: Record<Slot, Size[]> = {
  front: ["thumb", "medium", "large"],
  back: ["thumb", "medium", "large"],
  left: ["thumb", "medium", "large"],
  right: ["thumb", "medium", "large"],
  spec: ["medium", "large"],
};
/** Columna de la tabla product_colors donde se guarda el token de cada tipo de imagen. */
export const SLOT_COLUMN = { front: "front", back: "back", left: "side_left", right: "side_right", spec: "spec" } as const satisfies Record<Slot, string>;

interface HasTokens { front: string | null; back: string | null; side_left: string | null; side_right: string | null; spec: string | null }
export const tokenOf = (color: HasTokens, slot: Slot): string | null => color[SLOT_COLUMN[slot]];
/** Todas las imágenes de un color (para borrarlas junto con él). */
export const allTokens = (color: HasTokens) => SLOTS.map((slot) => ({ token: tokenOf(color, slot), slot }));
const MAX_BYTES: Record<Size, number> = { thumb: 200_000, medium: 900_000, large: 3_000_000 };
const IMMUTABLE = "public, max-age=31536000, immutable";

export function isSlot(v: string): v is Slot {
  return (SLOTS as readonly string[]).includes(v);
}

export function randomHex(bytes: number): string {
  return [...crypto.getRandomValues(new Uint8Array(bytes))].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function newToken(colorId: number | string, slot: Slot): string {
  return `${colorId}-${slot}-${randomHex(4)}`;
}

export function keysFor(token: string, slot: Slot): string[] {
  return SLOT_SIZES[slot].map((size) => `img/${token}-${size}.webp`);
}

export function isWebp(b: Uint8Array): boolean {
  const tag = (o: number, s: string) => [...s].every((c, i) => b[o + i] === c.charCodeAt(0));
  return b.length > 12 && tag(0, "RIFF") && tag(8, "WEBP");
}

async function fileBytes(form: FormData, field: string, max: number): Promise<Uint8Array> {
  const file = form.get(field);
  if (!(file instanceof Blob)) throw new HttpError(400, `Falta la imagen "${field}"`);
  if (file.size > max) throw new HttpError(413, `La imagen "${field}" supera el máximo (${Math.round(max / 1000)} KB)`);
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!isWebp(bytes)) throw new HttpError(400, `La imagen "${field}" debe estar en formato WebP`);
  return bytes;
}

export interface SlotUpload { files: Partial<Record<Size, Uint8Array>>; blur: string | null }

export async function readSlotUpload(request: Request, slot: Slot): Promise<SlotUpload> {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    throw new HttpError(400, "Se esperaba un formulario con las imágenes");
  }
  const files: Partial<Record<Size, Uint8Array>> = {};
  for (const size of SLOT_SIZES[slot]) files[size] = await fileBytes(form, size, MAX_BYTES[size]);
  const blurRaw = form.get("blur");
  let blur: string | null = null;
  if (typeof blurRaw === "string" && blurRaw) {
    if (blurRaw.length > 600 || !/^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(blurRaw)) throw new HttpError(400, "Placeholder inválido");
    blur = blurRaw;
  }
  return { files, blur };
}

export async function storeSlot(env: Env, token: string, slot: Slot, upload: SlotUpload) {
  for (const size of SLOT_SIZES[slot]) {
    await env.IMAGES.put(`img/${token}-${size}.webp`, upload.files[size]!, {
      httpMetadata: { contentType: "image/webp", cacheControl: IMMUTABLE },
    });
  }
}

export async function deleteTokens(env: Env, items: { token: string | null; slot: Slot }[]) {
  const keys = items.flatMap((i) => (i.token ? keysFor(i.token, i.slot) : []));
  if (keys.length) await env.IMAGES.delete(keys);
}

const IMG_PATH = /^[A-Za-z0-9_./-]+$/;

export async function serveImage(request: Request, env: Env, pathname: string): Promise<Response> {
  const key = decodeURIComponent(pathname.slice(1)); // "img/…"
  if (!IMG_PATH.test(key) || key.includes("..") || !key.startsWith("img/")) throw new HttpError(404, "No encontrado");
  const obj = await env.IMAGES.get(key);
  if (!obj) throw new HttpError(404, "No encontrado");
  const headers = new Headers({
    "content-type": obj.httpMetadata?.contentType ?? "application/octet-stream",
    "cache-control": obj.httpMetadata?.cacheControl ?? IMMUTABLE,
    etag: obj.httpEtag,
    "x-content-type-options": "nosniff",
  });
  if (request.headers.get("if-none-match") === obj.httpEtag) return new Response(null, { status: 304, headers });
  return new Response(obj.body, { headers });
}
