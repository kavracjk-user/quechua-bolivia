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

test("Buscador detecta tipos de prenda y sinónimos en tienda, y enlaces rápidos conectan tienda y cuenta maestra", async ({ page, isMobile }) => {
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

  await section.getByRole("link", { name: /Ver catálogo PDF IA/i }).click();
  await expect(page).toHaveURL(/\?catalogo=ia#coleccion/);
  await expect(section.getByRole("status")).toContainText(`${catalog.readyModels} productos`);
  await section.getByRole("link", { name: /Ver colección base/i }).click();
  await expect(page).toHaveURL(/#coleccion$/);

  if (isMobile) {
    await page.getByRole("button", { name: "Abrir menú" }).click();
    await page.getByRole("link", { name: "Administración", exact: true }).click();
  } else {
    await page.getByRole("banner").getByRole("link", { name: "Admin", exact: true }).click();
  }
  await expect(page).toHaveURL(/\/admin\/?$/);
  await page.getByRole("link", { name: /Volver a la página principal/i }).click();
  await expect(page).toHaveURL(/\/$/);
});

test("Panel /admin permite importar en 1 clic el catálogo PDF recreado con IA", async ({ page }) => {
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
  await page.getByLabel("Elegir imagen del QR").setInputFiles({
    name: "qr-yape-celular.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.from(qrJpg),
  });
  await expect(page.getByRole("img", { name: "QR de Yape actual" })).toBeVisible({ timeout: 10000 });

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
