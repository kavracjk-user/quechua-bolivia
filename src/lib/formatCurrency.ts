export function formatCurrency(price: number | null) {
  return price === null ? "Consultar precio" : new Intl.NumberFormat("es-BO", { style: "currency", currency: "BOB", maximumFractionDigits: 2 }).format(price);
}
