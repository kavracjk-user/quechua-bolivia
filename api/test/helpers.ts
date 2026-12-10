import { readFileSync } from "node:fs";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { hashPassword } from "../src/auth.ts";
import { handle } from "../src/index.ts";
import type { D1Like, D1Result, D1Statement, Env, R2Like, R2ObjectLike } from "../src/types.ts";

class Stmt implements D1Statement {
  db: DatabaseSync;
  sql: string;
  params: unknown[];
  constructor(db: DatabaseSync, sql: string, params: unknown[] = []) {
    this.db = db; this.sql = sql; this.params = params;
  }
  bind(...values: unknown[]) { return new Stmt(this.db, this.sql, values); }
  private args() { return this.params as SQLInputValue[]; }
  async first<T = unknown>() { return ((this.db.prepare(this.sql).get(...this.args()) as T | undefined) ?? null); }
  async all<T = unknown>(): Promise<D1Result<T>> { return { results: this.db.prepare(this.sql).all(...this.args()) as T[], success: true }; }
  async run(): Promise<D1Result> { this.db.prepare(this.sql).run(...this.args()); return { results: [], success: true }; }
}

export class FakeD1 implements D1Like {
  raw: DatabaseSync;
  constructor() {
    this.raw = new DatabaseSync(":memory:");
    this.raw.exec(readFileSync(new URL("../schema.sql", import.meta.url), "utf8"));
  }
  prepare(sql: string) { return new Stmt(this.raw, sql); }
  async batch(statements: D1Statement[]) {
    this.raw.exec("BEGIN");
    try {
      const out: D1Result[] = [];
      for (const s of statements) out.push(await s.run());
      this.raw.exec("COMMIT");
      return out;
    } catch (e) { this.raw.exec("ROLLBACK"); throw e; }
  }
}

export class FakeR2 implements R2Like {
  store = new Map<string, { bytes: Uint8Array; contentType?: string; cacheControl?: string; etag: string }>();
  seq = 0;
  async get(key: string): Promise<R2ObjectLike | null> {
    const o = this.store.get(key);
    if (!o) return null;
    return { body: o.bytes as BodyInit, httpEtag: o.etag, httpMetadata: { contentType: o.contentType, cacheControl: o.cacheControl } };
  }
  async put(key: string, value: ArrayBuffer | Uint8Array | string, options?: { httpMetadata?: { contentType?: string; cacheControl?: string } }) {
    const bytes = typeof value === "string" ? new TextEncoder().encode(value) : value instanceof Uint8Array ? value : new Uint8Array(value);
    this.store.set(key, { bytes, contentType: options?.httpMetadata?.contentType, cacheControl: options?.httpMetadata?.cacheControl, etag: `"${++this.seq}"` });
  }
  async delete(keys: string | string[]) { for (const k of Array.isArray(keys) ? keys : [keys]) this.store.delete(k); }
  keys(prefix = "") { return [...this.store.keys()].filter((k) => k.startsWith(prefix)); }
}

export const PASSWORD = "clave-segura-123";

export async function makeEnv() {
  const db = new FakeD1();
  const images = new FakeR2();
  const env: Env = { DB: db, IMAGES: images, ADMIN_PASSWORD_HASH: await hashPassword(PASSWORD, 1000), SESSION_SECRET: "secreto-de-prueba-largo-1234567890" };
  return { env, db, images };
}

export function fakeWebp(extra = 0) {
  const head = [0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50];
  return new Uint8Array([...head, ...new Array(8 + extra).fill(7)]);
}

export function imageForm(sizes: string[], opts: { blur?: string; skip?: string } = {}) {
  const f = new FormData();
  for (const size of sizes) if (size !== opts.skip) f.set(size, new Blob([fakeWebp(size.length)], { type: "image/webp" }), `${size}.webp`);
  if (opts.blur) f.set("blur", opts.blur);
  return f;
}

export interface CallOptions { json?: unknown; form?: FormData; cookie?: string; headers?: Record<string, string>; csrf?: boolean }

export async function call(env: Env, method: string, path: string, o: CallOptions = {}) {
  const headers = new Headers(o.headers);
  if (o.cookie) headers.set("cookie", o.cookie);
  if (method !== "GET" && o.csrf !== false) headers.set("x-qb-admin", "1");
  let body: BodyInit | undefined;
  const hasBody = method !== "GET" && method !== "HEAD";
  if (hasBody && o.json !== undefined) { headers.set("content-type", "application/json"); body = JSON.stringify(o.json); }
  if (hasBody && o.form) body = o.form;
  return handle(new Request(`https://tienda.test${path}`, { method, headers, body }), env);
}

export async function loginCookie(env: Env) {
  const res = await call(env, "POST", "/api/admin/login", { json: { password: PASSWORD } });
  if (res.status !== 200) throw new Error(`login falló: ${res.status}`);
  return (res.headers.get("set-cookie") ?? "").split(";")[0];
}
