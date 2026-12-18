-- Esquema D1 (SQLite). Aplicar con: npm run api:db:init
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS categories (
  id         TEXT PRIMARY KEY,
  name       TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS products (
  id             TEXT PRIMARY KEY,             -- código visible, ej. QB-0001
  slug           TEXT NOT NULL UNIQUE,
  name           TEXT NOT NULL,
  description    TEXT NOT NULL DEFAULT '',
  category_id    TEXT REFERENCES categories(id),
  gender         TEXT NOT NULL DEFAULT 'na' CHECK (gender IN ('mujer','varon','unisex','na')),
  price          INTEGER,                      -- Bs enteros; NULL = "Consultar precio"
  price_original INTEGER,                      -- precio anterior (tachado)
  active         INTEGER NOT NULL DEFAULT 1,
  featured       INTEGER NOT NULL DEFAULT 0,
  created_at     TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at     TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_products_filter ON products(active, gender, category_id);

-- Un color = un juego de imágenes. Cada slot guarda un "token" de versión;
-- las URLs son /img/<token>-thumb.webp, -medium.webp y -large.webp.
CREATE TABLE IF NOT EXISTS product_colors (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  name       TEXT NOT NULL,
  hex        TEXT,
  sizes      TEXT NOT NULL DEFAULT '',         -- "XS,S,M"
  sort_order INTEGER NOT NULL DEFAULT 0,
  front      TEXT,
  back       TEXT,
  side_left  TEXT,                             -- lateral izquierdo
  side_right TEXT,                             -- lateral derecho
  spec       TEXT,                             -- ficha técnica
  blur       TEXT                              -- placeholder borroso del frente
);
CREATE INDEX IF NOT EXISTS idx_colors_product ON product_colors(product_id, sort_order);

CREATE TABLE IF NOT EXISTS price_history (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id     TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  price          INTEGER,
  price_original INTEGER,
  changed_at     TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS login_attempts (
  ip TEXT NOT NULL,
  at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_login_attempts ON login_attempts(ip, at);

-- Registro de auditoría (inicios de sesión, borrados, publicaciones, ajustes)
CREATE TABLE IF NOT EXISTS audit_log (
  id     INTEGER PRIMARY KEY AUTOINCREMENT,
  at     INTEGER NOT NULL,
  ip     TEXT NOT NULL,
  action TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_audit_at ON audit_log(at);
