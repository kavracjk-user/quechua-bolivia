import type { Product } from "@/features/catalog/types/product";

const STOP_WORDS = new Set(["de", "del", "la", "las", "el", "los", "para", "con", "en", "y", "o", "un", "una"]);

/** Sinónimos bidireccionales por tipo de prenda o equipamiento outdoor. */
const GARMENT_SYNONYMS: readonly (readonly string[])[] = [
  ["chaqueta", "casaca", "campera", "parka", "abrigo", "chamarra"],
  ["chaleco", "gilet", "vest"],
  ["cortaviento", "rompeviento", "impermeable", "chubasquero", "softshell", "poncho"],
  ["polar", "forro", "sudadera", "buzo", "chompa", "sweater"],
  ["camiseta", "polera", "remera", "playera"],
  ["camisa", "camisero"],
  ["polo", "chomba"],
  ["pantalon", "jogger", "cargo"],
  ["short", "bermuda", "pantaloneta"],
  ["calza", "legging", "licra", "malla"],
  ["calzado", "zapato", "zapatilla", "tenis", "bota", "botin"],
  ["sandalia", "ojota", "chancleta"],
  ["mochila", "morral", "macuto"],
  ["bolso", "maleta", "maletin", "duffel", "tula"],
  ["rinonera", "banano", "canguro", "cangurera"],
  ["gorro", "gorra", "visera", "jockey"],
  ["gafa", "lente", "antiparra"],
  ["bata", "albornoz", "salida"],
  ["cuerda", "soga", "comba"],
  ["carpa", "tienda"],
  ["termo", "cantimplora", "botella"],
  ["linterna", "frontal"],
];

const SYNONYM_MAP = new Map<string, readonly string[]>();

export function normalizeSearchText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function stemSpanishWord(word: string): string {
  if (word.length > 4 && word.endsWith("es")) return word.slice(0, -2);
  if (word.length > 3 && word.endsWith("s")) return word.slice(0, -1);
  return word;
}

for (const group of GARMENT_SYNONYMS) {
  const stemmedGroup = [...new Set(group.map((w) => stemSpanishWord(normalizeSearchText(w))))];
  for (const w of stemmedGroup) SYNONYM_MAP.set(w, stemmedGroup);
}

export interface SearchableItem {
  id: string;
  name: string;
  brand?: string | null;
  categoryLabel?: string;
  description?: string;
  colorNames?: string[];
  sizes?: string[];
}

export function matchesCatalogSearch(item: SearchableItem, rawQuery: string): boolean {
  const cleanQuery = normalizeSearchText(rawQuery);
  if (!cleanQuery) return true;

  const rawTokens = cleanQuery.split(/\s+/).filter(Boolean);
  const meaningful = rawTokens.filter((t) => !STOP_WORDS.has(t));
  const tokens = meaningful.length > 0 ? meaningful : rawTokens;

  const haystackRaw = normalizeSearchText(
    [
      item.id,
      item.name,
      item.brand ?? "",
      item.categoryLabel ?? "",
      item.description ?? "",
      ...(item.colorNames ?? []),
      ...(item.sizes ?? []),
    ].join(" "),
  );

  if (haystackRaw.includes(cleanQuery)) return true;

  const haystackWords = haystackRaw.split(/\s+/).filter(Boolean);
  const haystackStems = haystackWords.map(stemSpanishWord);

  return tokens.every((token) => {
    const stem = stemSpanishWord(token);
    const candidates = SYNONYM_MAP.get(stem) ?? [stem];
    return candidates.some((candidate) =>
      token.length <= 2
        ? haystackWords.some((w) => w === token || w.startsWith(token))
        : haystackRaw.includes(candidate) || haystackStems.some((hw) => hw.includes(candidate)),
    );
  });
}

export function productToSearchable(product: Product, categoryLabel: string): SearchableItem {
  return {
    id: product.id,
    name: product.name,
    brand: product.brand,
    categoryLabel,
    description: product.description,
    colorNames: [...(product.colorVariants?.map((v) => v.name) ?? []), ...product.colors],
    sizes: product.sizes,
  };
}
