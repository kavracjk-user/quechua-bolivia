import type { Product } from "@/features/catalog/types/product";

export function buildWhatsAppMessage(product?: Product, selection?: { size?: string; color?: string }) {
  if (!product) return "Hola, QUECHUA BOLIVIA. Me gustaría recibir información sobre su colección outdoor.";
  const lines = ["Hola, QUECHUA BOLIVIA. Estoy interesado en el siguiente producto:", "", `Producto: ${product.name}`, `Código: ${product.id}`];
  if (selection?.size && product.sizes.includes(selection.size)) lines.push(`Talla: ${selection.size}`);
  if (selection?.color && product.colors.includes(selection.color)) lines.push(`Color: ${selection.color}`);
  return [...lines, "", "¿Podrían confirmarme el precio y la disponibilidad?"].join("\n");
}

export function buildWhatsAppUrl(phone: string | null, message: string) {
  if (!phone) return null;
  const normalized = phone.replace(/[\s()+-]/g, "");
  if (!/^[1-9]\d{7,14}$/.test(normalized)) return null;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}
