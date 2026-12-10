/** El QR vale hasta el final del día indicado (fecha local). Sin fecha no vence. */
export function isQrExpired(validUntil: string | null, now = new Date()) {
  if (!validUntil || !/^\d{4}-\d{2}-\d{2}$/.test(validUntil)) return false;
  const [year, month, day] = validUntil.split("-").map(Number);
  return now > new Date(year, month - 1, day, 23, 59, 59, 999);
}
