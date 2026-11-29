import lighthouse from "lighthouse";
import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";

await mkdir("artifacts", { recursive: true });
const chrome = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL ?? (process.platform === "win32" ? "msedge" : undefined), args: ["--remote-debugging-port=9222"] });
try {
  const result = await lighthouse("http://127.0.0.1:3000", {
    port: 9222,
    onlyCategories: ["performance", "accessibility", "best-practices", "seo"],
    output: "html",
    logLevel: "error",
    formFactor: "mobile",
    screenEmulation: { mobile: true, width: 390, height: 844, deviceScaleFactor: 1, disabled: false },
  });
  if (!result) throw new Error("Lighthouse no produjo un informe");
  await writeFile("artifacts/lighthouse-mobile.html", result.report);
  await writeFile("artifacts/lighthouse-mobile.json", JSON.stringify(result.lhr));
  const { categories, audits } = result.lhr;
  const summary = {
    measuredAt: new Date().toISOString(),
    environment: "Compilación estática local · Edge/Chromium · Lighthouse móvil con throttling simulado",
    scores: Object.fromEntries(Object.entries(categories).map(([key, value]) => [key, Math.round(value.score * 100)])),
    metrics: Object.fromEntries(["first-contentful-paint", "largest-contentful-paint", "total-blocking-time", "cumulative-layout-shift", "speed-index"].map((key) => [key, audits[key].displayValue])),
    notes: "SEO incluye noindex intencional durante la demostración. INP requiere interacciones reales y datos de campo.",
  };
  await writeFile("artifacts/performance-summary.json", JSON.stringify(summary, null, 2));
  console.log(JSON.stringify(summary, null, 2));
} finally { await chrome.close(); }
