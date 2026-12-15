import { test, expect } from "@playwright/test";

test("Vista ?catalogo=ia muestra las prendas recreadas con IA, categorías reales y sin imágenes rotas", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));

  await page.goto("/?catalogo=ia#coleccion");
  const catalog = page.locator("#coleccion");
  await expect(catalog.getByRole("status")).toContainText("17 productos");
  await expect(catalog.getByRole("article")).toHaveCount(17);

  const broken = await catalog.locator("img").evaluateAll((imgs) =>
    imgs
      .filter((img) => img instanceof HTMLImageElement && img.complete && img.naturalWidth === 0)
      .map((img) => (img as HTMLImageElement).src),
  );
  expect(broken).toEqual([]);
  expect(errors).toEqual([]);

  await catalog.getByRole("article").first().getByRole("button").first().click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText(/Bs\.?\s*330/)).toBeVisible();
});

test("Panel /admin permite importar en 1 clic el catálogo PDF recreado con IA", async ({ page }) => {
  await page.goto("/admin/");
  await page.getByLabel(/Contraseña/i).fill("demo1234");
  await page.getByRole("button", { name: /Entrar/i }).click();
  await page.getByRole("button", { name: "Carga masiva", exact: true }).click();

  await expect(page.getByRole("heading", { name: "Catálogo PDF recreado con IA" })).toBeVisible();
  const importBtn = page.getByRole("button", { name: /Importar 17 productos listos al panel/i });
  await expect(importBtn).toBeVisible();
  await importBtn.click();

  await expect(page.getByRole("heading", { name: "Carga terminada" })).toBeVisible({ timeout: 25000 });
  await expect(page.getByText(/19 de 19 subidas/)).toBeVisible();
});
