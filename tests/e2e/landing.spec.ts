import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { mkdir } from "node:fs/promises";

test.beforeEach(async ({ page }) => { await page.goto("/"); });

test("Navegación principal y menú móvil accesible", async ({ page, isMobile }) => {
  if (isMobile) {
    const toggle = page.locator('button[aria-controls="main-navigation"]');
    await toggle.click(); await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await page.keyboard.press("Escape"); await expect(toggle).toBeFocused();
    await toggle.click();
  }
  await page.getByRole("navigation", { name: "Navegación principal" }).getByRole("link", { name: "Colección" }).click();
  await expect(page).toHaveURL(/#coleccion/); await expect(page.getByRole("heading", { name: "Nuestros productos." })).toBeVisible();
  if (isMobile) await expect(page.getByRole("button", { name: "Abrir menú" })).toHaveAttribute("aria-expanded", "false");
});
test("La portada muestra cuatro destinos reales sin productos flotantes", async ({ page }) => {
  const hero = page.locator("#inicio");
  await expect(hero.getByRole("group", { name: /^1 de 4/ })).toBeVisible();
  await expect(hero.locator('img[src*="/products/"]')).toHaveCount(0);
  for (let i = 1; i < 4; i++) {
    await hero.getByRole("button", { name: "Paisaje siguiente" }).click();
    await expect(hero.getByRole("group", { name: new RegExp("^" + (i + 1) + " de 4") })).toBeVisible();
  }
  await hero.getByRole("button", { name: "Paisaje siguiente" }).click();
  await expect(hero.getByRole("group", { name: /^1 de 4/ })).toBeVisible();
  await hero.focus(); await page.keyboard.press("End");
  await expect(hero.getByRole("group", { name: /^4 de 4/ })).toBeVisible();
  await page.keyboard.press("Home");
  await hero.getByRole("button", { name: "Mostrar Huayna Potosí", exact: true }).click();
  await expect(hero.getByRole("group", { name: /^2 de 4/ })).toBeVisible();
});

test("El visor inmersivo permite recorrer los seis modelos originales", async ({ page }) => {
  await page.getByRole("button", { name: "Ver detalles de Chaqueta acolchada azul" }).click();
  const dialog = page.getByRole("dialog");
  const names = ["Chaqueta acolchada azul", "Cortaviento verde oliva", "Pantalón cargo trekking", "Mochila de trekking", "Zapatilla de senderismo gris", "Calzado de senderismo oscuro"];
  for (const name of names) {
    await expect(dialog.getByRole("heading", { name: name + ".", exact: true })).toBeVisible();
    await expect(dialog.getByRole("img", { name, exact: true })).toBeVisible();
    await dialog.getByRole("button", { name: "Producto siguiente", exact: true }).click();
  }
  await expect(dialog.getByRole("heading", { name: "Chaqueta acolchada azul.", exact: true })).toBeVisible();
  await dialog.getByRole("button", { name: "Producto anterior", exact: true }).click();
  await expect(dialog.getByRole("heading", { name: "Calzado de senderismo oscuro.", exact: true })).toBeVisible();
});

test("Flechas laterales del visor sincronizan miniaturas, logo vuelve a inicio y botón de vista trasera", async ({ page }) => {
  await page.getByRole("button", { name: "Ver detalles de Chaqueta acolchada azul" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("button", { name: "Producto siguiente", exact: true })).toHaveCount(1);
  await expect(dialog.getByRole("button", { name: "Producto anterior", exact: true })).toHaveCount(1);
  await expect(dialog.getByRole("button", { name: "Ver Chaqueta acolchada azul", exact: true })).toHaveAttribute("aria-pressed", "true");
  const flipBtn = dialog.getByRole("button", { name: "Ver parte trasera", exact: true });
  await expect(flipBtn).toBeEnabled();
  await flipBtn.click();
  await expect(dialog.getByRole("button", { name: "Ver parte delantera", exact: true })).toHaveAttribute("aria-pressed", "true");

  await dialog.getByRole("button", { name: "Producto siguiente", exact: true }).click();
  await expect(dialog.getByRole("heading", { name: "Cortaviento verde oliva.", exact: true })).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Ver parte trasera", exact: true })).toBeEnabled();
  await expect(dialog.getByRole("button", { name: "Ver Cortaviento verde oliva", exact: true })).toHaveAttribute("aria-pressed", "true");

  await dialog.getByRole("button", { name: "Producto anterior", exact: true }).click();
  await expect(dialog.getByRole("heading", { name: "Chaqueta acolchada azul.", exact: true })).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Ver Chaqueta acolchada azul", exact: true })).toHaveAttribute("aria-pressed", "true");

  await dialog.getByRole("button", { name: "Producto anterior", exact: true }).click();
  await expect(dialog.getByRole("heading", { name: "Calzado de senderismo oscuro.", exact: true })).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Ver Calzado de senderismo oscuro", exact: true })).toHaveAttribute("aria-pressed", "true");

  await dialog.getByRole("link", { name: "Quechua Bolivia, inicio", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.locator("#inicio")).toBeInViewport();
});

test("Tarjetas apiladas sincronizadas, SKU dinámico y ficha completa sin carrito simulado", async ({ page }) => {
  await page.getByRole("button", { name: "Ver detalles de Chaqueta acolchada azul" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("SKU: QB-001")).toBeVisible();
  await expect(dialog.getByRole("button", { name: /AÑADIR AL CARRITO/i })).toHaveCount(0);

  await dialog.getByRole("button", { name: "Producto siguiente", exact: true }).click();
  await expect(dialog.getByText("SKU: QB-002")).toBeVisible();
  await expect(dialog.getByRole("button", { name: "/productos/cortaviento-verde-oliva" })).toBeVisible();

  const specBtn = dialog.getByRole("button", { name: "VER FICHA COMPLETA", exact: true });
  await specBtn.click();
  const specDialog = page.getByRole("dialog", { name: "Ficha técnica · Cortaviento verde oliva.", exact: true });
  await expect(specDialog).toBeVisible();
  await expect(specDialog.getByText("/productos/cortaviento-verde-oliva", { exact: true })).toBeVisible();
  await specDialog.getByRole("button", { name: "Ver vista trasera", exact: true }).click();
  await expect(specDialog.getByRole("img", { name: "Cortaviento verde oliva — vista trasera", exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(specDialog).toHaveCount(0);
  await expect(specBtn).toBeFocused();
});

test("Zoom, miniaturas y teclado del detalle", async ({ page }) => {
  await page.getByRole("button", { name: "Ver detalles de Chaqueta acolchada azul" }).click();
  const dialog = page.getByRole("dialog");
  const zoom = dialog.getByRole("button", { name: "Ampliar fotografía del producto" });
  await zoom.click(); await expect(zoom).toHaveAttribute("aria-pressed", "true");
  await dialog.getByRole("button", { name: "Restablecer tamaño de la fotografía" }).click();
  await expect(zoom).toHaveAttribute("aria-pressed", "false");
  await dialog.getByRole("button", { name: "Ver Mochila de trekking", exact: true }).click();
  await expect(dialog.getByRole("heading", { name: "Mochila de trekking." })).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(dialog.getByRole("heading", { name: "Zapatilla de senderismo gris." })).toBeVisible();
  await expect(dialog.getByRole("group", { name: "Elige tu talla" })).toHaveCount(0);
});

test("Gestos horizontales en el visor conservan el desplazamiento vertical", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Interacción táctil");
  await page.getByRole("button", { name: "Ver detalles de Chaqueta acolchada azul" }).click();
  const scene = page.locator("dialog h2").locator("..").locator("..");
  await scene.evaluate((element) => {
    const start = new Touch({ identifier: 1, target: element, clientX: 300, clientY: 300 });
    element.dispatchEvent(new TouchEvent("touchstart", { touches: [start], bubbles: true }));
    const end = new Touch({ identifier: 1, target: element, clientX: 100, clientY: 310 });
    element.dispatchEvent(new TouchEvent("touchend", { changedTouches: [end], bubbles: true }));
  });
  await expect(page.getByRole("heading", { name: "Cortaviento verde oliva." })).toBeVisible();
  await scene.evaluate((element) => {
    const start = new Touch({ identifier: 2, target: element, clientX: 100, clientY: 300 });
    element.dispatchEvent(new TouchEvent("touchstart", { touches: [start], bubbles: true }));
    const end = new Touch({ identifier: 2, target: element, clientX: 110, clientY: 500 });
    element.dispatchEvent(new TouchEvent("touchend", { changedTouches: [end], bubbles: true }));
  });
  await expect(page.getByRole("heading", { name: "Cortaviento verde oliva." })).toBeVisible();
});

test("La consulta desde el visor enlaza a WhatsApp 72773887 con producto, detalles y enlace exacto", async ({ page }) => {
  await page.getByRole("button", { name: "Ver detalles de Chaqueta acolchada azul" }).click();
  await page.getByRole("button", { name: "Ver Calzado de senderismo oscuro", exact: true }).click();
  await expect(page).toHaveURL(/\?producto=calzado-senderismo-oscuro/);
  const viewer = page.getByRole("dialog", { name: "Calzado de senderismo oscuro." });
  const waLink = viewer.getByRole("link", { name: "Consultar por WhatsApp", exact: true });
  await expect(waLink).toBeVisible();
  const href = await waLink.getAttribute("href");
  expect(href).toMatch(/^https:\/\/wa\.me\/59172773887\?text=/);
  const text = new URL(href!).searchParams.get("text") ?? "";
  expect(text).toContain("Producto: Calzado de senderismo oscuro");
  expect(text).toContain("Código: QB-006");
  expect(text).toContain("Categoría: Calzados");
  expect(text).toContain("Detalle:");
  expect(text).toContain("Enlace del producto:\n");
  expect(text).toContain("producto=calzado-senderismo-oscuro");
});

test("El visor ocupa la pantalla y mantiene el cierre visible al desplazar", async ({ page, isMobile }) => {
  await page.getByRole("button", { name: "Ver detalles de Chaqueta acolchada azul" }).click();
  const viewer = page.getByRole("dialog");
  for (const width of isMobile ? [390] : [320, 768, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    const box = await viewer.boundingBox();
    expect(box?.width).toBe(width); expect(box?.height).toBe(844);
    expect(await viewer.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
    await viewer.evaluate((element) => { element.scrollTop = element.scrollHeight; });
    await expect(viewer.getByRole("button", { name: "Cerrar ventana" })).toBeInViewport();
  }
  await viewer.getByRole("button", { name: "Cerrar ventana" }).click();
  await expect(viewer).toHaveCount(0);
});

test("Filtros, categorías visuales y categoría vacía", async ({ page }) => {
  const catalog = page.locator("#coleccion");
  await expect(catalog.getByRole("article")).toHaveCount(6);
  await catalog.getByRole("button", { name: "Calzados", exact: true }).click();
  await expect(catalog.getByRole("article")).toHaveCount(2);
  await catalog.getByRole("button", { name: "Camping", exact: true }).click();
  await expect(catalog.getByRole("heading", { name: "Estamos preparando nuevos caminos." })).toBeVisible();
  await expect(catalog.getByRole("article")).toHaveCount(0);
  await catalog.getByRole("button", { name: "Ver todos los productos" }).click();
  await expect(catalog.getByRole("article")).toHaveCount(6);
  await page.getByRole("button", { name: "Explorar Mochilas", exact: true }).click();
  await expect(catalog.getByRole("article")).toHaveCount(1);
  await expect(catalog.getByRole("heading", { level: 3, name: "Mochila de trekking" })).toBeVisible();
});
test("Detalle de producto contiene foco y restaura el foco al cerrar", async ({ page }) => {
  const trigger = page.getByRole("button", { name: "Ver detalles de Chaqueta acolchada azul" });
  await trigger.click(); const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible(); await expect(dialog.getByRole("heading", { name: "Chaqueta acolchada azul" })).toBeVisible();
  await expect(dialog.getByText("Consultar precio", { exact: true })).toBeVisible();
  for (let i = 0; i < 5; i++) { await page.keyboard.press("Tab"); expect(await dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true); }
  await page.keyboard.press("Escape"); await expect(dialog).toHaveCount(0); await expect(trigger).toBeFocused();
  await trigger.click(); await page.getByRole("button", { name: "Cerrar ventana" }).click(); await expect(dialog).toHaveCount(0);
});
test("Enlace directo ?producto= abre el modelo y genera mensaje de WhatsApp completo", async ({ page }) => {
  await page.goto("/?producto=mochila-trekking");
  const dialog = page.getByRole("dialog", { name: "Mochila de trekking." });
  await expect(dialog).toBeVisible();
  const cardWa = page.locator("#coleccion").getByRole("link", { name: "Consultar por WhatsApp: Mochila de trekking", exact: true });
  const href = await cardWa.getAttribute("href");
  expect(href).toMatch(/^https:\/\/wa\.me\/59172773887\?text=/);
  const text = new URL(href!).searchParams.get("text") ?? "";
  expect(text).toContain("Producto: Mochila de trekking");
  expect(text).toContain("Código: QB-004");
  expect(text).toContain("Categoría: Mochilas");
  expect(text).toContain("Mochila de trekking azul con bolsillos y correas ajustables");
  expect(text).toContain("?producto=mochila-trekking");
});
test("Las actividades conducen al catálogo filtrado", async ({ page }) => {
  await page.locator("#actividades").getByRole("link").filter({ has: page.getByRole("heading", { name: "Trekking", exact: true }) }).click();
  await expect(page).toHaveURL(/categoria=mochilas#coleccion/);
  await expect(page.locator("#coleccion").getByRole("article")).toHaveCount(1);
});
test("Accesibilidad WCAG de la página y el modal", async ({ page }) => {
  await page.evaluate(() => document.fonts.ready);
  let results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
  expect(results.violations.map((violation) => ({ id: violation.id, nodes: violation.nodes.map((node) => ({ target: node.target, summary: node.failureSummary })) }))).toEqual([]);
  await page.getByRole("button", { name: "Ver detalles de Chaqueta acolchada azul" }).click();
  results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
  expect(results.violations.map((violation) => ({ id: violation.id, nodes: violation.nodes.map((node) => ({ target: node.target, summary: node.failureSummary })) }))).toEqual([]);
});
test("Sin errores de consola, hidratación ni imágenes rotas", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  await page.reload();
  await page.locator("footer").scrollIntoViewIfNeeded();
  await page.waitForLoadState("networkidle");
  expect(await page.locator("img").evaluateAll((images) => images.filter((image) => image instanceof HTMLImageElement && image.complete && image.naturalWidth === 0).map((image) => (image as HTMLImageElement).src))).toEqual([]);
  expect(errors).toEqual([]);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, nofollow");
});
test("Responsive de 320 a 1920 px sin desbordamiento", async ({ page, isMobile }) => {
  test.skip(isMobile, "Matriz de tamaños en escritorio");
  for (const width of [320, 375, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 1000 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `Ancho ${width}`).toBe(true);
    const hero = page.locator("#inicio");
    for (const element of [hero.locator("h1"), hero.getByRole("link", { name: "Explorar colección" }), hero.getByRole("img", { name: "Nevado Sajama y llamas en los bofedales del Parque Nacional Sajama, Bolivia" })]) {
      const box = await element.boundingBox(); expect(box).not.toBeNull();
      expect(box!.x).toBeGreaterThanOrEqual(-1); expect(box!.x + box!.width).toBeLessThanOrEqual(width + 1);
    }
  }
});
test("Movimiento reducido conserva la navegación", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" }); await page.reload();
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior)).toBe("auto");
  await page.getByRole("button", { name: "Paisaje siguiente" }).click();
  await expect(page.locator("#inicio").getByRole("group", { name: /^2 de 4/ })).toBeVisible();
  await page.getByRole("button", { name: "Ver detalles de Chaqueta acolchada azul" }).click();
  await page.getByRole("button", { name: "Producto siguiente" }).click();
  await expect(page.getByRole("heading", { name: "Cortaviento verde oliva." })).toBeVisible();
});
test("Capturas de revisión visual", async ({ page }, testInfo) => {
  await mkdir("artifacts", { recursive: true });
  await page.evaluate(() => document.fonts.ready);
  await page.locator("footer").scrollIntoViewIfNeeded(); await page.waitForLoadState("networkidle");
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await page.screenshot({ path: `artifacts/${testInfo.project.name}-full.png`, fullPage: true, animations: "disabled" });
  await page.screenshot({ path: `artifacts/${testInfo.project.name}-hero.png`, animations: "disabled" });
  await page.getByRole("button", { name: "Ver detalles de Chaqueta acolchada azul" }).click();
  await expect(page.locator("dialog h2").locator("..").locator("..")).toHaveCSS("opacity", "1");
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `artifacts/${testInfo.project.name}-product-viewer.png`, animations: "disabled" });
});
