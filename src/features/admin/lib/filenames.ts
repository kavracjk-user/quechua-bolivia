// Nombres para la carga masiva. Ya NO son obligatorios: cualquier nombre sirve y se puede corregir en pantalla.
// Atajo opcional para cargar muchos a la vez:  CODIGO_color_frente.jpg  CODIGO_color_espalda.jpg  CODIGO_color_ficha.jpg
// Sin color:  CODIGO_frente.jpg  (se usa el color "Único")
export type UploadSlot = "front" | "back" | "left" | "right" | "spec";

const ALIASES: Record<string, UploadSlot> = {
  frente: "front", delantera: "front", delantero: "front", front: "front", f: "front",
  espalda: "back", trasera: "back", trasero: "back", atras: "back", back: "back", b: "back",
  ficha: "spec", tecnica: "spec", fichatecnica: "spec", spec: "spec",
  izquierdo: "left", izquierda: "left", izq: "left", left: "left", lateralizquierdo: "left", lateralizq: "left", lateralizquierda: "left",
  derecho: "right", derecha: "right", der: "right", right: "right", lateralderecho: "right", lateralder: "right", lateralderecha: "right",
};
const DEFAULT_COLOR = "Único";

export interface ParsedName { code: string; color: string; slot: UploadSlot }

function plain(text: string): string {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[\s-]+/g, "");
}

function titleCase(text: string): string {
  const t = text.trim().replace(/\s+/g, " ");
  return t.charAt(0).toUpperCase() + t.slice(1).toLowerCase();
}

export function parseImageName(filename: string): ParsedName | null {
  const base = filename.replace(/^.*[\\/]/, "").replace(/\.[A-Za-z0-9]{2,5}$/, "");
  const parts = base.split("_").map((p) => p.trim()).filter(Boolean);
  if (parts.length < 2) return null;
  const code = parts[0].toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9-]{1,23}$/.test(code)) return null;
  const slot = ALIASES[plain(parts[parts.length - 1])];
  if (!slot) return null;
  const color = parts.length > 2 ? titleCase(parts.slice(1, -1).join(" ")) : DEFAULT_COLOR;
  return { code, color, slot };
}

export interface BulkGroup { code: string; colors: Map<string, Partial<Record<UploadSlot, number>>> }

/** Agrupa archivos por producto y color. Devuelve también los que no cumplen la convención. */
export function groupUploads(names: string[]): { groups: Map<string, BulkGroup>; rejected: number[]; duplicates: number[] } {
  const groups = new Map<string, BulkGroup>();
  const rejected: number[] = [];
  const duplicates: number[] = [];
  names.forEach((name, index) => {
    const parsed = parseImageName(name);
    if (!parsed) { rejected.push(index); return; }
    let group = groups.get(parsed.code);
    if (!group) { group = { code: parsed.code, colors: new Map() }; groups.set(parsed.code, group); }
    const key = parsed.color;
    const slots = group.colors.get(key) ?? {};
    if (slots[parsed.slot] !== undefined) { duplicates.push(index); return; }
    slots[parsed.slot] = index;
    group.colors.set(key, slots);
  });
  return { groups, rejected, duplicates };
}


export interface GuessedName { product: string; color: string; slot: UploadSlot }

/** Para nombres libres (por ejemplo "12031foro.jpg" o "chaqueta azul atras.jpg"): detecta el lado por palabras y usa el resto como nombre del producto. */
export function guessFromName(filename: string): GuessedName {
  const base = filename.replace(/^.*[\\/]/, "").replace(/\.[A-Za-z0-9]{2,5}$/, "").trim();
  const tokens = base.split(/[\s_.-]+/).filter(Boolean);
  let slot: UploadSlot | null = null;
  const rest: string[] = [];
  for (const token of tokens) {
    const side = token.length > 1 ? ALIASES[plain(token)] : undefined;
    if (side && slot === null) { slot = side; continue; }
    if (plain(token) === "lateral") continue;
    rest.push(token);
  }
  const product = rest.join(" ").trim() || base || "Producto";
  return { product: product.slice(0, 80), color: DEFAULT_COLOR, slot: slot ?? "front" };
}
