"use client";

import { useEffect, useState } from "react";
import type { ListResult } from "../types";
import { errorMessage, type AdminContext } from "./context";
import styles from "./Admin.module.css";

const PAGE_SIZE = 25;
const money = (n: number) => `Bs ${n.toLocaleString("es-BO")}`;

export function ProductList({ ctx, onEdit }: { ctx: AdminContext; onEdit: (id: string | null) => void }) {
  const { api, categories } = ctx;
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState<"" | "active" | "draft">("");
  const [page, setPage] = useState(1);
  const key = JSON.stringify([q, category, status, page]);
  const [result, setResult] = useState<{ key: string; data: ListResult | null; error?: string }>({ key: "", data: null });
  const loading = result.key !== key;

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      api.listProducts({ q, category, status, page, pageSize: PAGE_SIZE })
        .then((data) => { if (!cancelled) setResult({ key, data }); })
        .catch((e) => { if (!cancelled) setResult({ key, data: null, error: errorMessage(e) }); });
    }, q ? 250 : 0);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [api, key, q, category, status, page]);

  const data = result.key === key ? result.data : null;
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  const categoryName = (id: string | null) => categories.find((c) => c.id === id)?.name ?? "Sin categoría";

  return (
    <section aria-labelledby="products-title">
      <div className={styles.pageHead}>
        <h1 id="products-title">Productos{data ? <span className={styles.count}> · {data.total}</span> : null}</h1>
        <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} onClick={() => onEdit(null)}>+ Nuevo producto</button>
      </div>
      <div className={styles.toolbar}>
        <input className={styles.input} type="search" placeholder="Buscar por prenda, tipo, marca o código" aria-label="Buscar" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
        <select className={styles.input} aria-label="Categoría" value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }}>
          <option value="">Todas las categorías</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select className={styles.input} aria-label="Estado" value={status} onChange={(e) => { setStatus(e.target.value as typeof status); setPage(1); }}>
          <option value="">Todos</option>
          <option value="active">Publicados</option>
          <option value="draft">Borradores</option>
        </select>
      </div>
      {result.error && result.key === key && <p role="alert" className={styles.errorText}>{result.error}</p>}
      {loading && <p className={styles.hint} role="status">Cargando…</p>}
      {data && data.items.length === 0 && <div className={`${styles.card} ${styles.empty}`}>No hay productos todavía. Pulsa «Nuevo producto» para crear el primero.</div>}
      {data && data.items.length > 0 && (
        <ul className={styles.rows}>
          {data.items.map((p) => {
            const front = p.colors.find((c) => c.front)?.front ?? null;
            return (
              <li key={p.id}>
                <button type="button" className={styles.row} onClick={() => onEdit(p.id)}>
                  <span className={styles.thumb}>
                    {front ? (
                      // eslint-disable-next-line @next/next/no-img-element -- miniatura del panel
                      <img src={api.imageUrl(front, "thumb")} alt="" loading="lazy" />
                    ) : <span aria-hidden="true">—</span>}
                  </span>
                  <span className={styles.rowMain}>
                    <strong>{p.name}</strong>
                    <small>{p.id} · {categoryName(p.category)} · {p.colors.length} {p.colors.length === 1 ? "color" : "colores"}</small>
                  </span>
                  <span className={styles.rowPrice}>
                    {p.price == null ? <em>Consultar</em> : <>{p.priceOriginal != null && <s>{money(p.priceOriginal)}</s>} <b>{money(p.price)}</b></>}
                  </span>
                  <span className={`${styles.badge} ${p.active ? styles.badgeOk : styles.badgeDraft}`}>{p.active ? "Publicado" : "Borrador"}</span>
                  {!front && <span className={`${styles.badge} ${styles.badgeWarn}`}>Sin foto</span>}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {data && pages > 1 && (
        <div className={styles.pager}>
          <button type="button" className={styles.btn} disabled={page <= 1} onClick={() => setPage(page - 1)}>← Anterior</button>
          <span>Página {page} de {pages}</span>
          <button type="button" className={styles.btn} disabled={page >= pages} onClick={() => setPage(page + 1)}>Siguiente →</button>
        </div>
      )}
    </section>
  );
}
