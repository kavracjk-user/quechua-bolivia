import { test, expect } from "@playwright/test";
import { mkdir } from "node:fs/promises";

const profiles = [
  { id: "mobile-320", width: 320, height: 568 },
  { id: "iphone-compact", width: 375, height: 667 },
  { id: "iphone-portrait", width: 390, height: 844 },
  { id: "iphone-landscape", width: 844, height: 390 },
  { id: "android-compact", width: 360, height: 800 },
  { id: "android-large", width: 412, height: 915 },
  { id: "android-landscape", width: 800, height: 360 },
  { id: "tablet-portrait", width: 768, height: 1024 },
  { id: "tablet-landscape", width: 1024, height: 768 },
];

for (const profile of profiles) {
  test(`Uso táctil: ${profile.id}`, async ({ browser, baseURL }) => {
    const context = await browser.newContext({ viewport: { width: profile.width, height: profile.height }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
    try {
      const page = await context.newPage();
      await page.goto(baseURL!);
      await page.evaluate(() => document.fonts.ready);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      const menu = page.getByRole("button", { name: "Abrir menú" });
      if (await menu.isVisible()) await menu.tap();
      await page.getByRole("navigation", { name: "Navegación principal" }).getByRole("link", { name: "Colección", exact: true }).tap();
      const catalog = page.locator("#coleccion");
      await catalog.getByRole("button", { name: "Calzados", exact: true }).tap();
      await expect(catalog.getByRole("article")).toHaveCount(2);
      const consultTarget = await catalog.getByRole("link", { name: "Consultar por WhatsApp: Zapatilla de senderismo gris", exact: true }).boundingBox();
      expect(consultTarget!.width).toBeGreaterThanOrEqual(44);
      expect(consultTarget!.height).toBeGreaterThanOrEqual(44);
      await page.getByRole("button", { name: "Ver detalles de Zapatilla de senderismo gris" }).tap();
      const viewer = page.getByRole("dialog");
      await expect(viewer.getByRole("heading", { name: "Zapatilla de senderismo gris." })).toBeVisible();
      const next = viewer.getByRole("button", { name: "Producto siguiente", exact: true });
      const nextBox = await next.boundingBox();
      expect(nextBox!.width).toBeGreaterThanOrEqual(44); expect(nextBox!.height).toBeGreaterThanOrEqual(44);
      await next.tap();
      await expect(viewer.getByRole("heading", { name: "Calzado de senderismo oscuro." })).toBeVisible();
      await expect(viewer.locator("h2").locator("..").locator("..")).toHaveCSS("opacity", "1");
      expect(await viewer.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
      await mkdir("artifacts/devices", { recursive: true });
      await page.screenshot({ path: `artifacts/devices/${profile.id}.png`, animations: "disabled" });
      const waLink = viewer.getByRole("link", { name: "Consultar por WhatsApp", exact: true });
      const waBox = await waLink.boundingBox();
      expect(waBox!.height).toBeGreaterThanOrEqual(44);
      const waHref = await waLink.getAttribute("href");
      expect(waHref).toMatch(/^https:\/\/wa\.me\/59177105330\?text=/);
      expect(new URL(waHref!).searchParams.get("text")).toContain("Código: QB-006");
      await expect(viewer.getByRole("button", { name: "Cerrar ventana" })).toBeInViewport();
      await viewer.getByRole("button", { name: "Cerrar ventana" }).tap();
      await expect(viewer).toHaveCount(0);
    } finally { await context.close(); }
  });
}
