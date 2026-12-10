import { getCategoryName } from "@/data/categories";
import type { Product } from "@/features/catalog/types/product";

export function buildProductUrl(slug: string, baseUrl?: string | null) {
  const path = `/?producto=${encodeURIComponent(slug)}`;
  if (!baseUrl) return path;
  return `${baseUrl.replace(/\/$/, "")}${path}`;
}

export function buildPaymentMessage(product: Product, selection?: { color?: string; url?: string }) {
  const lines = ["Hola, QUECHUA BOLIVIA. Ya realicé el pago por Yape de este producto:", "", `Producto: ${product.name}`, `Código: ${product.id}`];
  if (selection?.color) lines.push(`Color: ${selection.color}`);
  if (product.price !== null) lines.push(`Monto: ${product.currency ?? "Bs. "}${product.price}`);
  if (selection?.url) lines.push("", "Enlace del producto:", selection.url);
  return [...lines, "", "Adjunto mi comprobante. ¿Me confirman la entrega?"].join("\n");
}

export function buildWhatsAppMessage(
  product?: Product,
  selection?: { size?: string; color?: string; sku?: string; url?: string },
) {
  if (!product) return "Hola, QUECHUA BOLIVIA. Me gustaría recibir información sobre su colección outdoor.";
  const matchedVariant = selection?.color
    ? product.colorVariants?.find((variant) => variant.name === selection.color)
    : undefined;
  const code = selection?.sku && matchedVariant?.sku === selection.sku ? selection.sku : product.id;
  const lines = [
    "Hola, QUECHUA BOLIVIA. Estoy interesado en el siguiente producto:",
    "",
    `Producto: ${product.name}`,
    `Código: ${code}`,
    `Categoría: ${getCategoryName(product.categoryId)}`,
  ];
  if (product.description) lines.push(`Detalle: ${product.description}`);
  if (selection?.size && product.sizes.includes(selection.size)) lines.push(`Talla: ${selection.size}`);
  const hasColor = Boolean(selection?.color && (product.colors.includes(selection.color) || matchedVariant));
  if (hasColor && selection?.color) lines.push(`Color: ${selection.color}`);
  if (product.price !== null) lines.push(`Precio: ${product.currency ?? "Bs. "}${product.price}`);
  if (selection?.url) lines.push("", "Enlace del producto:", selection.url);
  return [...lines, "", "¿Podrían confirmarme el precio y la disponibilidad?"].join("\n");
}

export function buildWhatsAppUrl(phone: string | null, message: string) {
  if (!phone) return null;
  const normalized = phone.replace(/[\s()+-]/g, "");
  if (!/^[1-9]\d{7,14}$/.test(normalized)) return null;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}
