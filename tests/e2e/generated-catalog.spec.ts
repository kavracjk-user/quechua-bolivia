import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";

const catalog = JSON.parse(readFileSync("public/catalogo/catalog.json", "utf8")) as {
  readyModels: number;
  generatedImages: number;
};

test("Vista ?catalogo=ia muestra las prendas recreadas con IA, categorías reales y sin imágenes rotas", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));

  await page.goto("/?catalogo=ia#coleccion");
  const section = page.locator("#coleccion");
  await expect(section.getByRole("status")).toContainText(`${catalog.readyModels} productos`);
  const expectedCards = Math.min(24, catalog.readyModels);
  await expect(section.getByRole("article")).toHaveCount(expectedCards);

  const broken = await section.locator("img").evaluateAll((imgs) =>
    imgs
      .filter((img) => img instanceof HTMLImageElement && img.complete && img.naturalWidth === 0)
      .map((img) => (img as HTMLImageElement).src),
  );
  expect(broken).toEqual([]);
  expect(errors).toEqual([]);

  await section.getByRole("article").first().getByRole("button").first().click();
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
  const importBtn = page.getByRole("button", {
    name: new RegExp(`Importar ${catalog.readyModels} productos listos al panel`, "i"),
  });
  await expect(importBtn).toBeVisible();
  await importBtn.click();

  await expect(page.getByRole("heading", { name: "Carga terminada" })).toBeVisible({ timeout: 35000 });
  await expect(page.getByText(new RegExp(`${catalog.generatedImages} de ${catalog.generatedImages} subidas`))).toBeVisible();
});
