export const categories = [
  { id: "chaquetas", name: "Chaquetas", image: "/images/products/chaqueta-azul-card.webp", icon: "jacket" },
  { id: "cortavientos", name: "Cortavientos", image: "/images/products/cortaviento-oliva-card.webp", icon: "wind" },
  { id: "pantalones", name: "Pantalones", image: "/images/products/pantalon-cargo-card.webp", icon: "pants" },
  { id: "calzados", name: "Calzados", image: "/images/products/calzado-oscuro-card.webp", icon: "footprints" },
  { id: "mochilas", name: "Mochilas", image: "/images/products/mochila-trekking-card.webp", icon: "backpack" },
  { id: "camping", name: "Camping", image: "/images/bolivia/salar-de-uyuni-card.webp", icon: "tent" },
] as const;

/** Categorías creadas desde el panel (se registran al cargar el catálogo). */
let extraCategories = new Map<string, string>();
export function registerCategories(list: { id: string; name: string }[]) {
  extraCategories = new Map(list.map((category) => [category.id, category.name]));
}

export function getCategoryName(id: string) {
  return categories.find((category) => category.id === id)?.name ?? extraCategories.get(id) ?? id;
}
