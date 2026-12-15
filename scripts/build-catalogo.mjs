import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CATALOGO_DIR = path.join(ROOT, "public", "catalogo");

export const CATEGORY_NAMES = {
  "chaquetas": "Chaquetas",
  "cortavientos": "Cortavientos",
  "polares-sudaderas": "Polares y Sudaderas",
  "camisas-polos": "Camisas y Polos",
  "pantalones": "Pantalones",
  "calzados": "Calzados",
  "mochilas": "Mochilas",
  "camping": "Camping",
  "natacion-fitness": "Natación y Fitness",
  "accesorios": "Accesorios",
};

const slugify = (text) =>
  String(text || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64) || "producto";

export async function cutWhiteBgToWebp(srcPath, destPath, colorName = "") {
  const { data, info } = await sharp(srcPath)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const { width: w, height: h } = info;
  const total = w * h;
  const isWhiteProduct = /\b(blanc[oa]|crema|marfil)\b/i.test(colorName);
  const isLightProduct = isWhiteProduct || /\b(platead[oa]|gris\s*clar[oa])\b/i.test(colorName);

  let sumR = 0, sumG = 0, sumB = 0, count = 0;
  const patch = 8;
  for (const [sx, sy] of [[0, 0], [w - patch, 0], [0, h - patch], [w - patch, h - patch]]) {
    for (let dy = 0; dy < patch; dy++) {
      for (let dx = 0; dx < patch; dx++) {
        const x = Math.max(0, Math.min(w - 1, sx + dx));
        const y = Math.max(0, Math.min(h - 1, sy + dy));
        const o = (y * w + x) * 4;
        if (data[o] >= 225 && data[o + 1] >= 225 && data[o + 2] >= 225) {
          sumR += data[o];
          sumG += data[o + 1];
          sumB += data[o + 2];
          count++;
        }
      }
    }
  }
  const bgR = count ? sumR / count : 252;
  const bgG = count ? sumG / count : 252;
  const bgB = count ? sumB / count : 252;
  const bgTint = bgB - bgR;

  const minFloor = isWhiteProduct ? 236 : isLightProduct ? 212 : 204;
  const maxSat = isWhiteProduct ? 7 : 16;
  const maxStep = isWhiteProduct ? 4 : isLightProduct ? 9 : 14;

  const canStep = (fromIdx, toIdx) => {
    const o2 = toIdx * 4;
    const r2 = data[o2], g2 = data[o2 + 1], b2 = data[o2 + 2];
    const min2 = Math.min(r2, g2, b2);
    const max2 = Math.max(r2, g2, b2);
    if (min2 < minFloor || max2 - min2 > maxSat) return false;
    if (isWhiteProduct && Math.abs((b2 - r2) - bgTint) > 5) return false;
    if (fromIdx < 0) {
      const dist = Math.max(Math.abs(r2 - bgR), Math.abs(g2 - bgG), Math.abs(b2 - bgB));
      return dist <= (isWhiteProduct ? 14 : 22);
    }
    const o1 = fromIdx * 4;
    const step = Math.max(
      Math.abs(r2 - data[o1]),
      Math.abs(g2 - data[o1 + 1]),
      Math.abs(b2 - data[o1 + 2]),
    );
    return step <= maxStep;
  };

  const removed = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const trySeed = (idx) => {
    if (!removed[idx] && canStep(-1, idx)) {
      removed[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < w; x++) {
    trySeed(x);
    trySeed((h - 1) * w + x);
  }
  for (let y = 0; y < h; y++) {
    trySeed(y * w);
    trySeed(y * w + (w - 1));
  }

  while (head < tail) {
    const idx = queue[head++];
    const x = idx % w;
    const y = (idx - x) / w;
    if (x > 0 && !removed[idx - 1] && canStep(idx, idx - 1)) { removed[idx - 1] = 1; queue[tail++] = idx - 1; }
    if (x + 1 < w && !removed[idx + 1] && canStep(idx, idx + 1)) { removed[idx + 1] = 1; queue[tail++] = idx + 1; }
    if (y > 0 && !removed[idx - w] && canStep(idx, idx - w)) { removed[idx - w] = 1; queue[tail++] = idx - w; }
    if (y + 1 < h && !removed[idx + w] && canStep(idx, idx + w)) { removed[idx + w] = 1; queue[tail++] = idx + w; }
  }

  if (!isWhiteProduct) {
    const isStrictBg = (idx) => {
      const o = idx * 4;
      const r = data[o], g = data[o + 1], b = data[o + 2];
      const min = Math.min(r, g, b);
      const max = Math.max(r, g, b);
      const dist = Math.max(Math.abs(r - bgR), Math.abs(g - bgG), Math.abs(b - bgB));
      return min >= 232 && max - min <= 14 && dist <= 15;
    };

    const seenHole = new Uint8Array(total);
    const comp = [];
    for (let start = 0; start < total; start++) {
      if (removed[start] || seenHole[start] || !isStrictBg(start)) continue;
      comp.length = 0;
      head = 0;
      tail = 0;
      seenHole[start] = 1;
      queue[tail++] = start;
      while (head < tail) {
        const idx = queue[head++];
        comp.push(idx);
        const x = idx % w;
        const y = (idx - x) / w;
        if (x > 0 && !removed[idx - 1] && !seenHole[idx - 1] && isStrictBg(idx - 1)) { seenHole[idx - 1] = 1; queue[tail++] = idx - 1; }
        if (x + 1 < w && !removed[idx + 1] && !seenHole[idx + 1] && isStrictBg(idx + 1)) { seenHole[idx + 1] = 1; queue[tail++] = idx + 1; }
        if (y > 0 && !removed[idx - w] && !seenHole[idx - w] && isStrictBg(idx - w)) { seenHole[idx - w] = 1; queue[tail++] = idx - w; }
        if (y + 1 < h && !removed[idx + w] && !seenHole[idx + w] && isStrictBg(idx + w)) { seenHole[idx + w] = 1; queue[tail++] = idx + w; }
      }
      if (comp.length >= 420) {
        for (const idx of comp) removed[idx] = 1;
      }
    }
  }

  for (let i = 0; i < total; i++) {
    if (removed[i]) data[i * 4 + 3] = 0;
  }

  for (let pass = 0; pass < 2; pass++) {
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = y * w + x;
        if (data[idx * 4 + 3] === 0) continue;
        const adjZero =
          (data[(idx - 1) * 4 + 3] === 0 ? 1 : 0) +
          (data[(idx + 1) * 4 + 3] === 0 ? 1 : 0) +
          (data[(idx - w) * 4 + 3] === 0 ? 1 : 0) +
          (data[(idx + w) * 4 + 3] === 0 ? 1 : 0);
        if (adjZero > 0) {
          const o = idx * 4;
          const min = Math.min(data[o], data[o + 1], data[o + 2]);
          const max = Math.max(data[o], data[o + 1], data[o + 2]);
          if (!isWhiteProduct && min >= 195 && max - min <= 18) {
            data[o + 3] = pass === 0 && adjZero >= 2 ? 0 : Math.round(data[o + 3] * 0.35);
          } else if (min >= 225) {
            data[o + 3] = Math.round(data[o + 3] * 0.55);
          }
        }
      }
    }
  }

  fs.mkdirSync(path.dirname(destPath), { recursive: true });
  await sharp(data, { raw: { width: w, height: h, channels: 4 } })
    .trim({ threshold: 10 })
    .resize(1100, 1100, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 88, alphaQuality: 100 })
    .toFile(destPath);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const extractedPath = process.argv[2];
  const manifestPath = process.argv[3];
  if (!extractedPath || !fs.existsSync(extractedPath)) {
    console.error("Uso: node scripts/build-catalogo.mjs <catalog-extracted.json> [generated-front-manifest.json]");
    process.exit(1);
  }
  const extracted = JSON.parse(fs.readFileSync(extractedPath, "utf8"));
  const manifest = manifestPath && fs.existsSync(manifestPath)
    ? JSON.parse(fs.readFileSync(manifestPath, "utf8"))
    : {};

  for (const slug of Object.keys(CATEGORY_NAMES)) {
    fs.mkdirSync(path.join(CATALOGO_DIR, slug), { recursive: true });
  }

  const groupCodes = new Map();
  let nextNum = 1;
  for (const item of extracted) {
    const groupSlug = slugify(item.product_group || item.product_name);
    if (!groupCodes.has(groupSlug)) {
      groupCodes.set(groupSlug, `QCH-${String(nextNum++).padStart(3, "0")}`);
    }
  }

  const catalogItems = [];
  let converted = 0;
  for (const item of extracted) {
    const catSlug = item.category_slug;
    const colorSlug = slugify(item.color_name);
    const groupSlug = slugify(item.product_group || item.product_name);
    const code = groupCodes.get(groupSlug);
    const fileName = `${code.toLowerCase()}-${groupSlug}-${colorSlug}-p${String(item.page).padStart(3, "0")}.webp`;
    const relWebPath = `/catalogo/${catSlug}/${fileName}`;
    const diskDest = path.join(CATALOGO_DIR, catSlug, fileName);

    const gen = manifest[String(item.page)];
    let imageStatus = fs.existsSync(diskDest) ? "generated" : "pending";
    if (gen?.ok && gen.image_path && fs.existsSync(gen.image_path)) {
      await cutWhiteBgToWebp(gen.image_path, diskDest, item.color_name);
      imageStatus = "generated";
      converted++;
    } else if (imageStatus === "generated") {
      converted++;
    }

    catalogItems.push({
      page: item.page,
      code,
      productGroup: groupSlug,
      name: item.product_name,
      brand: item.brand || null,
      categoryId: catSlug,
      categoryName: CATEGORY_NAMES[catSlug] || catSlug,
      gender: "varon",
      price: item.price > 0 ? item.price : null,
      priceOriginal: item.price_original > 0 && item.price > 0 && item.price_original > item.price ? item.price_original : null,
      colorName: item.color_name,
      colorHex: item.color_hex,
      sizes: item.sizes || [],
      specs: item.specs,
      description: item.description,
      hasBackViewInPdf: Boolean(item.has_back_view),
      imageFront: imageStatus === "generated" ? relWebPath : null,
      plannedPath: relWebPath,
      imageStatus,
    });
  }

  const productsMap = new Map();
  for (const item of catalogItems) {
    let prod = productsMap.get(item.code);
    if (!prod) {
      prod = {
        id: item.code,
        slug: `${item.productGroup}-${item.code.toLowerCase()}`,
        name: item.name,
        brand: item.brand,
        categoryId: item.categoryId,
        categoryName: item.categoryName,
        gender: item.gender,
        price: item.price,
        priceOriginal: item.priceOriginal,
        description: item.description,
        specs: item.specs,
        sizes: [...item.sizes],
        variants: [],
      };
      productsMap.set(item.code, prod);
    } else {
      for (const s of item.sizes) if (!prod.sizes.includes(s)) prod.sizes.push(s);
    }
    prod.variants.push({
      page: item.page,
      sku: `${item.code}-P${String(item.page).padStart(3, "0")}`,
      colorName: item.colorName,
      colorHex: item.colorHex,
      sizes: item.sizes,
      imageFront: item.imageFront,
      plannedPath: item.plannedPath,
      imageStatus: item.imageStatus,
    });
  }

  const groupedProducts = [...productsMap.values()];
  const readyProducts = groupedProducts.filter((p) => p.variants.some((v) => v.imageStatus === "generated"));
  const categoriesSummary = Object.entries(CATEGORY_NAMES).map(([id, name]) => {
    const items = catalogItems.filter((x) => x.categoryId === id);
    return {
      id,
      name,
      totalItems: items.length,
      uniqueModels: new Set(items.map((x) => x.code)).size,
      generatedImages: items.filter((x) => x.imageStatus === "generated").length,
    };
  });

  fs.writeFileSync(
    path.join(CATALOGO_DIR, "catalog.json"),
    JSON.stringify(
      {
        sourcePdf: "CATÁLOGO HOMBRES ACTUALIZADO A NOVIEMBRE (1).pdf",
        totalPages: catalogItems.length,
        uniqueModels: groupedProducts.length,
        generatedImages: converted,
        readyModels: readyProducts.length,
        pendingImages: catalogItems.length - converted,
        categories: categoriesSummary,
        products: groupedProducts,
        items: catalogItems,
      },
      null,
      2,
    ),
    "utf8",
  );
  console.log(`Catálogo actualizado: ${converted}/${catalogItems.length} imágenes WebP (${readyProducts.length} modelos listos).`);
}
