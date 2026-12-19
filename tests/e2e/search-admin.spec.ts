import { test, expect } from "@playwright/test";

test("Buscador detecta tipos de prenda y sinónimos en la tienda", async ({ page }) => {
  await page.goto("/#coleccion");
  const search = page.getByPlaceholder(/Buscar prenda/i);
  await expect(search).toBeVisible();
  await search.fill("casaca azul");
  const section = page.locator("#coleccion");
  await expect(section.getByRole("article")).toHaveCount(1);
  await expect(section.getByRole("heading", { name: "Chaqueta acolchada azul" })).toBeVisible();

  await search.fill("algoinexistente123");
  await expect(section.getByRole("button", { name: "Ver todos los productos" })).toBeVisible();
  await section.getByRole("button", { name: "Ver todos los productos" }).click();
  await expect(section.getByRole("article")).toHaveCount(6);
});

test("El panel se abre escribiendo /admin/ y vuelve a la tienda", async ({ page }) => {
  await page.goto("/admin/");
  await expect(page).toHaveURL(/\/admin\/?$/);
  await page.getByRole("link", { name: /Volver a la página principal/i }).click();
  await expect(page).toHaveURL(/\/$/);
});

test("Panel: subir un QR de Yape en JPG lo convierte y lo muestra", async ({ page }) => {
  await page.goto("/admin/");
  await page.getByLabel(/Contraseña/i).fill("demo1234");
  await page.getByRole("button", { name: /Entrar/i }).click();
  await expect(page.getByRole("link", { name: /Ver tienda/i })).toBeVisible();

  await page.getByRole("button", { name: "Ajustes", exact: true }).click();
  const qrJpg = await page.evaluate(async () => {
    const c = document.createElement("canvas");
    c.width = 120;
    c.height = 120;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, 120, 120);
    ctx.fillStyle = "#111111";
    ctx.fillRect(20, 20, 80, 80);
    const blob = await new Promise<Blob>((r) => c.toBlob((b) => r(b!), "image/jpeg", 0.9));
    return Array.from(new Uint8Array(await blob.arrayBuffer()));
  });
  await page.getByLabel("Elegir imagen del QR").setInputFiles({ name: "qr-yape-celular.jpg", mimeType: "image/jpeg", buffer: Buffer.from(qrJpg) });
  await expect(page.getByRole("img", { name: "QR de Yape actual" })).toBeVisible({ timeout: 10000 });
});
