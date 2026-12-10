import { HttpError } from "./http.ts";
import { GENDERS, type Gender } from "./types.ts";

export function str(v: unknown, label: string, min: number, max: number): string {
  if (typeof v !== "string") throw new HttpError(400, `${label}: texto requerido`);
  const s = v.trim();
  if (s.length < min || s.length > max) throw new HttpError(400, `${label}: debe tener entre ${min} y ${max} caracteres`);
  return s;
}

export function optStr(v: unknown, label: string, max: number): string | null {
  if (v == null || v === "") return null;
  return str(v, label, 1, max);
}

export function intOrNull(v: unknown, label: string, min: number, max: number): number | null {
  if (v == null || v === "") return null;
  const n = typeof v === "number" ? v : Number(v);
  if (!Number.isInteger(n) || n < min || n > max) throw new HttpError(400, `${label}: número entero entre ${min} y ${max}`);
  return n;
}

export function gender(v: unknown): Gender {
  if (typeof v === "string" && (GENDERS as readonly string[]).includes(v)) return v as Gender;
  throw new HttpError(400, "género inválido (mujer, varon, unisex o na)");
}

export function checkPrices(price: number | null, original: number | null) {
  if (original != null && price == null) throw new HttpError(400, "Indica el precio actual junto al precio anterior");
  if (original != null && price != null && original <= price) throw new HttpError(400, "El precio anterior debe ser mayor que el actual");
}

export function productCode(v: unknown): string {
  if (typeof v !== "string" || !/^[A-Za-z0-9_-]{2,24}$/.test(v.trim())) throw new HttpError(400, "código inválido (2 a 24 letras, números, - o _)");
  return v.trim().toUpperCase();
}

export function hex(v: unknown): string | null {
  if (v == null || v === "") return null;
  if (typeof v !== "string" || !/^#[0-9a-fA-F]{6}$/.test(v)) throw new HttpError(400, "color hex inválido (ej. #1f3a5f)");
  return v.toLowerCase();
}

export function sizes(v: unknown): string {
  if (v == null || v === "") return "";
  const list = Array.isArray(v) ? v : typeof v === "string" ? v.split(",") : null;
  if (!list) throw new HttpError(400, "tallas inválidas");
  const clean = list.map((s) => String(s).trim().toUpperCase()).filter(Boolean);
  if (clean.length > 20 || clean.some((s) => !/^[A-Z0-9./-]{1,6}$/.test(s))) throw new HttpError(400, "tallas inválidas (ej. XS, S, M, 38)");
  return [...new Set(clean)].join(",");
}

export function slugify(text: string): string {
  const s = text
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60).replace(/-+$/g, "");
  return s || "producto";
}
