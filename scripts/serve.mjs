import http from "node:http";
import { readFile, stat } from "node:fs/promises";
import { resolve, extname, sep } from "node:path";
import { gzip } from "node:zlib";
import { promisify } from "node:util";

const root = resolve("out");
const compress = promisify(gzip);
const types = { ".html": "text/html; charset=utf-8", ".js": "application/javascript", ".css": "text/css", ".json": "application/json; charset=utf-8", ".webp": "image/webp", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".txt": "text/plain", ".xml": "application/xml" };
http.createServer(async (req, res) => {
  try {
    const path = resolve(root, `.${decodeURIComponent(new URL(req.url, "http://localhost").pathname)}`);
    if (path !== root && !path.startsWith(root + sep)) { res.writeHead(403).end(); return; }
    const file = (await stat(path)).isDirectory() ? resolve(path, "index.html") : path;
    let body = await readFile(file);
    const contentType = types[extname(file)] ?? "application/octet-stream";
    const shouldCompress = /text|javascript|json|xml|svg/.test(contentType) && /gzip/.test(req.headers["accept-encoding"] ?? "");
    if (shouldCompress) body = await compress(body);
    res.writeHead(200, { "Content-Type": contentType, "Cache-Control": file.includes(`${sep}_next${sep}static${sep}`) ? "public, max-age=31536000, immutable" : "no-cache", "Vary": "Accept-Encoding", ...(shouldCompress ? { "Content-Encoding": "gzip" } : {}) });
    res.end(body);
  } catch { res.writeHead(404, { "Content-Type": "text/plain" }).end("No encontrado"); }
}).listen(Number(process.env.PORT ?? 3000), "127.0.0.1", () => console.log(`Local: http://127.0.0.1:${process.env.PORT ?? 3000}`));
