// Interfaces mínimas: D1 y R2 reales las cumplen de forma estructural;
// las pruebas usan versiones simuladas sin necesidad de instalar nada.
export interface D1Result<T = unknown> { results: T[]; success: boolean; meta?: unknown }
export interface D1Statement {
  bind(...values: unknown[]): D1Statement;
  first<T = unknown>(): Promise<T | null>;
  all<T = unknown>(): Promise<D1Result<T>>;
  run(): Promise<D1Result>;
}
export interface D1Like {
  prepare(sql: string): D1Statement;
  batch(statements: D1Statement[]): Promise<D1Result[]>;
}

export interface R2ObjectLike {
  body: BodyInit;
  httpEtag: string;
  httpMetadata?: { contentType?: string; cacheControl?: string };
}
export interface R2Like {
  get(key: string): Promise<R2ObjectLike | null>;
  put(
    key: string,
    value: ArrayBuffer | Uint8Array | string,
    options?: { httpMetadata?: { contentType?: string; cacheControl?: string } },
  ): Promise<unknown>;
  delete(keys: string | string[]): Promise<void>;
}

export interface Env {
  DB: D1Like;
  IMAGES: R2Like;
  ADMIN_PASSWORD_HASH: string;
  SESSION_SECRET: string;
  ALLOWED_ORIGIN?: string;
  ASSETS?: { fetch(request: Request): Promise<Response> };
}

export const GENDERS = ["mujer", "varon", "unisex", "na"] as const;
export type Gender = (typeof GENDERS)[number];
