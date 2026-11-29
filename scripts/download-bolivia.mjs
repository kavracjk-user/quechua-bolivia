import sharp from "sharp";
import { mkdir, readFile, writeFile } from "node:fs/promises";

const sources = JSON.parse(await readFile("public/images/bolivia/credits.json", "utf8"));
await mkdir("public/images/bolivia", { recursive: true });
const manifest = [];
for (const entry of sources) {
  const { id, title } = entry;
  if (!/^CC BY(?:-SA)? [234]\.0$/.test(entry.license)) throw new Error(`Licencia no verificada: ${title}`);
  let original;
  try { original = await readFile(`artifacts/${id}-source.jpg`); }
  catch {
    const response = await fetch(entry.originalUrl, { headers: { "User-Agent": "QuechuaBoliviaLocalPreview/1.0 (licensed landscape photographs)" } });
    if (!response.ok) throw new Error(`${title}: HTTP ${response.status}`);
    original = Buffer.from(await response.arrayBuffer());
    await writeFile(`artifacts/${id}-source.jpg`, original);
  }
  const image = sharp(original).rotate();
  await image.clone().resize({ width: 1920, withoutEnlargement: true }).webp({ quality: 83 }).toFile(`public/images/bolivia/${id}.webp`);
  await image.clone().resize(850, 1120, { fit: "cover", position: "attention" }).webp({ quality: 80 }).toFile(`public/images/bolivia/${id}-mobile.webp`);
  await image.clone().resize({ width: 680, withoutEnlargement: true }).webp({ quality: 78 }).toFile(`public/images/bolivia/${id}-card.webp`);
  manifest.push(entry);
  console.log(`${id}: descargado y optimizado`);
}
await writeFile("public/images/bolivia/credits.json", JSON.stringify(manifest, null, 2));
