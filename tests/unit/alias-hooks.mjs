import { statSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = new URL("../../src/", import.meta.url);
const isFile = (url) => { try { return statSync(fileURLToPath(url)).isFile(); } catch { return false; } };

export async function resolve(specifier, context, next) {
  let target = null;
  if (specifier.startsWith("@/")) target = new URL(specifier.slice(2), root).href;
  else if (/^\.\.?\//.test(specifier) && context.parentURL) target = new URL(specifier, context.parentURL).href;
  if (target) {
    for (const candidate of [target, `${target}.ts`, `${target}.tsx`, `${target}/index.ts`]) {
      if (isFile(candidate)) return next(candidate, context);
    }
  }
  return next(specifier, context);
}
