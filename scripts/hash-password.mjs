// Genera el hash de la contraseña del administrador (PBKDF2-SHA256, 100.000 iteraciones).
// Uso: npm run api:hash -- "mi contraseña larga"
// Luego: npx wrangler secret put ADMIN_PASSWORD_HASH --config api/wrangler.toml   (pegar el resultado)
import { webcrypto as crypto } from "node:crypto";

const password = process.argv[2];
if (!password || password.length < 10) {
  console.error('Indica una contraseña de al menos 10 caracteres: npm run api:hash -- "mi contraseña larga"');
  process.exit(1);
}
const iterations = 100_000;
const salt = crypto.getRandomValues(new Uint8Array(16));
const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations }, key, 256));
const b64 = (b) => Buffer.from(b).toString("base64");
console.log(`pbkdf2$${iterations}$${b64(salt)}$${b64(bits)}`);
console.log("\nTambién necesitas un SESSION_SECRET aleatorio:\n" + b64(crypto.getRandomValues(new Uint8Array(32))));
