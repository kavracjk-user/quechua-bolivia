import sharp from "sharp";
import { mkdir, readFile, writeFile, readdir } from "node:fs/promises";
import { createHash } from "node:crypto";

for (const dir of ["public/images/products", "public/images/bolivia", "public/branding", "artifacts"]) await mkdir(dir, { recursive: true });
const originals = ["design-reference.png", "logo-quechua-bolivia", ...(await readdir("resources/products")).map((name) => `resources/products/${name}`)];
const hashes = Object.fromEntries(await Promise.all(originals.map(async (path) => [path, createHash("sha256").update(await readFile(path)).digest("hex")])));
try {
  const baseline = JSON.parse(await readFile("artifacts/original-resources.sha256.json", "utf8"));
  for (const [path, hash] of Object.entries(baseline)) if (hashes[path] !== hash) throw new Error(`Recurso original modificado o ausente: ${path}`);
} catch (error) { if (error.code !== "ENOENT") throw error; }
await writeFile("artifacts/original-resources.sha256.json", JSON.stringify(hashes, null, 2));
for (const name of await readdir("resources/products")) {
  const source = sharp(await readFile(`resources/products/${name}`)).trim();
  await source.clone().resize({ width: 900, height: 1100, fit: "inside", withoutEnlargement: true }).webp({ quality: 86, alphaQuality: 100 }).toFile(`public/images/products/${name.replace(/\.png$/, ".webp")}`);
  await source.clone().resize({ width: 440, height: 520, fit: "inside", withoutEnlargement: true }).webp({ quality: 82, alphaQuality: 100 }).toFile(`public/images/products/${name.replace(/\.png$/, "-card.webp")}`);
}
const logo = sharp(await readFile("logo-quechua-bolivia"));
const { width = 1254, height = 1254 } = await logo.metadata();
// Remove only the black backdrop on a derivative; retain the original logotype and source.
const { data: logoPixels, info } = await logo.extract({ left: Math.round(width * .10), top: Math.round(height * .40), width: Math.round(width * .80), height: Math.round(height * .19) }).resize({ width: 500 }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
for (let i = 0; i < logoPixels.length; i += 4) {
  logoPixels[i + 3] = Math.max(logoPixels[i], logoPixels[i + 1], logoPixels[i + 2]);
  logoPixels[i] = 255; logoPixels[i + 1] = 255; logoPixels[i + 2] = 255;
}
await sharp(logoPixels, { raw: { width: info.width, height: info.height, channels: 4 } }).webp({ lossless: true }).toFile("public/branding/logo.webp");
const landscapes = JSON.parse(await readFile("public/images/bolivia/credits.json", "utf8"));
for (const { id } of landscapes) {
  const source = sharp(await readFile(`public/images/bolivia/${id}.webp`));
  await source.clone().resize({ width: 680, withoutEnlargement: true }).webp({ quality: 78 }).toFile(`public/images/bolivia/${id}-card.webp`);
  await source.clone().resize(850, 1120, { fit: "cover", position: "attention" }).webp({ quality: 80 }).toFile(`public/images/bolivia/${id}-mobile.webp`);
}
await writeFile("public/icon.svg", '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="12" fill="#101410"/><path d="m9 47 15-23 9 13 8-21 15 31M20 31l4 6 5-5M37 26l5 7 5-5" fill="none" stroke="#b7c48b" stroke-width="3"/><path d="M17 55h10" stroke="#d63832" stroke-width="3"/><path d="M27 55h10" stroke="#ebc447" stroke-width="3"/><path d="M37 55h10" stroke="#47844c" stroke-width="3"/></svg>');
console.log("Recursos optimizados; originales conservados.");
