"use client";

import { useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import { findDuplicates, planRows, runBulk, SLOT_ORDER, type BulkProgress, type UploadRow } from "../lib/bulk";
import { isImageFile, makeSlotFiles } from "../lib/imageCompress";
import { fetchGeneratedCatalogSummary, importGeneratedCatalog } from "../lib/importGeneratedCatalog";
import { GENDER_LABELS, SLOT_LABELS, type Gender, type Slot } from "../types";
import type { AdminContext } from "./context";
import styles from "./Admin.module.css";

const FOLDER_ATTRS = { webkitdirectory: "", directory: "" } as Record<string, string>;
const PAGE = 30;

function RowThumb({ file }: { file: File }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    const objectUrl = URL.createObjectURL(file);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- la URL del archivo se crea y se libera junto con el componente
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);
  // eslint-disable-next-line @next/next/no-img-element
  return url ? <img src={url} alt="" className={styles.rowThumb} /> : <span className={styles.rowThumb} />;
}

export function BulkUpload({ ctx, onDone }: { ctx: AdminContext; onDone: () => void }) {
  const { api, categories, notify, reloadCategories } = ctx;
  const [rows, setRows] = useState<UploadRow[]>([]);
  const [aiSummary, setAiSummary] = useState<{ readyModels: number; uniqueModels: number; generatedImages: number; totalPages: number } | null>(null);
  const [onlyReview, setOnlyReview] = useState(true);
  const [page, setPage] = useState(0);
  const [groupName, setGroupName] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [gender, setGender] = useState<Gender>("na");
  const [active, setActive] = useState(false);
  const [skipExisting, setSkipExisting] = useState(true);
  const [progress, setProgress] = useState<BulkProgress | null>(null);
  const [running, setRunning] = useState(false);
  const [over, setOver] = useState(false);
  const abort = useRef<AbortController | null>(null);
  const filesInput = useRef<HTMLInputElement>(null);
  const folderInput = useRef<HTMLInputElement>(null);

  const duplicates = useMemo(() => findDuplicates(rows), [rows]);
  const autoCount = rows.filter((row) => row.auto).length;
  const shown = onlyReview && rows.some((row) => !row.auto) ? rows.filter((row) => !row.auto) : rows;
  const pageRows = shown.slice(page * PAGE, page * PAGE + PAGE);
  const productCount = new Set(rows.map((row) => row.product.trim().toLowerCase())).size;

  function addFiles(list: FileList | File[] | null) {
    if (!list || running) return;
    const images = [...list].filter((f) => isImageFile(f)).sort((a, b) => a.name.localeCompare(b.name, "es", { numeric: true }));
    setRows(planRows(images));
    setProgress(null);
    setPage(0);
    if (images.length === 0) notify("No se encontraron imágenes válidas (JPG, PNG, WebP, AVIF, etc.)", "error");
  }
  function drop(event: DragEvent) {
    event.preventDefault();
    setOver(false);
    addFiles(event.dataTransfer.files);
  }
  function patch(id: number, changes: Partial<UploadRow>) {
    setRows((current) => current.map((row) => (row.id === id ? { ...row, ...changes, auto: false } : row)));
  }
  function assignGroup() {
    const name = groupName.trim();
    if (!name) return;
    const ids = new Set(pageRows.map((row) => row.id));
    setRows((current) => current.map((row) => (ids.has(row.id) ? { ...row, product: name, auto: false } : row)));
    setGroupName("");
  }

  useEffect(() => {
    let alive = true;
    void fetchGeneratedCatalogSummary().then((res) => {
      if (alive && res && res.generatedImages > 0) {
        setAiSummary({ readyModels: res.readyModels, uniqueModels: res.uniqueModels, generatedImages: res.generatedImages, totalPages: res.totalPages });
      }
    });
    return () => { alive = false; };
  }, []);

  async function startAiImport() {
    if (running) return;
    abort.current = new AbortController();
    setRunning(true);
    try {
      const result = await importGeneratedCatalog({ api, compress: makeSlotFiles, skipExisting, onProgress: setProgress, signal: abort.current.signal });
      reloadCategories();
      if (result.phase === "done") {
        notify(
          `Catálogo IA importado: ${result.done} imágenes subidas, ${result.createdProducts} productos nuevos${result.failed.length ? `, ${result.failed.length} con error` : ""}`,
          result.failed.length ? "error" : "ok",
        );
      }
    } finally {
      setRunning(false);
    }
  }

  async function start(list: UploadRow[]) {
    if (running || list.length === 0) return;
    abort.current = new AbortController();
    setRunning(true);
    try {
      const result = await runBulk({
        api, rows: list, compress: makeSlotFiles, onProgress: setProgress, signal: abort.current.signal,
        options: { categoryId: categoryId || null, gender, active, skipExisting },
      });
      if (result.phase === "done") notify(`Carga terminada: ${result.done} imágenes subidas${result.failed.length ? `, ${result.failed.length} con error` : ""}`, result.failed.length ? "error" : "ok");
    } finally {
      setRunning(false);
    }
  }

  const failedRows = progress?.failed.map((f) => f.row).filter((r): r is UploadRow => !!r) ?? [];
  const percent = progress && progress.total > 0 ? Math.round(((progress.done + progress.failed.filter((f) => f.row).length) / progress.total) * 100) : 0;
  const pages = Math.max(1, Math.ceil(shown.length / PAGE));

  return (
    <section aria-labelledby="bulk-title">
      <div className={styles.pageHead}><h1 id="bulk-title">Carga masiva</h1></div>
      {aiSummary && (
        <div className={styles.card}>
          <h2>Catálogo PDF recreado con IA</h2>
          <p className={styles.hint}>
            Disponibles en <code>/catalogo/</code>: <strong>{aiSummary.generatedImages}</strong> de {aiSummary.totalPages} imágenes sin fondo ({aiSummary.readyModels} de {aiSummary.uniqueModels} modelos con marca, precio, tallas y categoría).
          </p>
          <div className={styles.formActions}>
            <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} disabled={running} onClick={() => void startAiImport()}>
              {running ? "Importando…" : `Importar ${aiSummary.readyModels} productos listos al panel`}
            </button>
            <a href="/?catalogo=ia#coleccion" target="_blank" rel="noreferrer" className={styles.btn}>
              Ver vista previa en tienda
            </a>
            {running && <button type="button" className={`${styles.btn} ${styles.btnDanger}`} onClick={() => abort.current?.abort()}>Cancelar</button>}
          </div>
        </div>
      )}
      <div className={styles.card}>
        <h2>1. Elige las fotos</h2>
        <p className={styles.hint}>Sube tus fotos con el nombre que tengan. Después indicas a qué producto y a qué lado (delantera, trasera, laterales o ficha) corresponde cada una.</p>
        <p className={styles.hint}>Atajo opcional: si el nombre es <strong>CODIGO_color_lado.jpg</strong> (por ejemplo <strong>QB-0123_azul_frente.jpg</strong>), se asigna solo. Para el lado vale: frente, espalda, izquierdo, derecho o ficha.</p>
        <div className={`${styles.dropZone} ${over ? styles.slotOver : ""}`} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={drop}>
          <p>Arrastra aquí las fotos o una carpeta</p>
          <div className={styles.inline}>
            <button type="button" className={styles.btn} disabled={running} onClick={() => filesInput.current?.click()}>Elegir fotos</button>
            <button type="button" className={styles.btn} disabled={running} onClick={() => folderInput.current?.click()}>Elegir carpeta</button>
          </div>
        </div>
        <input ref={filesInput} type="file" multiple accept="image/*" className={styles.hidden} aria-label="Elegir fotos" onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
        <input ref={folderInput} type="file" multiple className={styles.hidden} aria-label="Elegir carpeta" {...FOLDER_ATTRS} onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
      </div>

      {rows.length > 0 && (
        <div className={styles.card}>
          <h2>2. Revisa a dónde va cada foto</h2>
          <ul className={styles.summary}>
            <li><strong>{rows.length}</strong> imágenes</li>
            <li><strong>{productCount}</strong> productos</li>
            {autoCount > 0 && <li><strong>{autoCount}</strong> asignadas por su nombre</li>}
            {duplicates.size > 0 && <li className={styles.errorText}><strong>{duplicates.size}</strong> repetidas (no se subirán)</li>}
          </ul>
          <p className={styles.hint}>En «Producto» escribe un código existente (QB-0001) para agregar fotos a ese producto, o un nombre nuevo para crearlo. Las fotos que tengan el mismo nombre van al mismo producto.</p>

          {autoCount > 0 && autoCount < rows.length && (
            <label className={styles.check}><input type="checkbox" checked={onlyReview} onChange={(e) => { setOnlyReview(e.target.checked); setPage(0); }} /> Mostrar solo las que necesitan revisión</label>
          )}
          <div className={styles.groupBar}>
            <input className={styles.input} value={groupName} placeholder="Producto para todas las fotos de esta página" aria-label="Producto para todas las fotos de esta página" onChange={(e) => setGroupName(e.target.value)} />
            <button type="button" className={styles.btn} disabled={!groupName.trim() || running} onClick={assignGroup}>Aplicar a las {pageRows.length} fotos</button>
          </div>

          <ul className={styles.rowList}>
            {pageRows.map((row) => (
              <li key={row.id} className={`${styles.rowItem} ${duplicates.has(row.id) ? styles.rowDupe : ""}`}>
                <RowThumb file={row.file} />
                <span className={styles.rowName} title={row.file.name}>{row.file.name}{duplicates.has(row.id) && <em> · repetida</em>}</span>
                <label className={styles.field}><span className={styles.label}>Producto</span>
                  <input className={styles.input} value={row.product} disabled={running} onChange={(e) => patch(row.id, { product: e.target.value })} />
                </label>
                <label className={styles.field}><span className={styles.label}>Color</span>
                  <input className={styles.input} value={row.color} disabled={running} onChange={(e) => patch(row.id, { color: e.target.value })} />
                </label>
                <label className={styles.field}><span className={styles.label}>Lado</span>
                  <select className={styles.input} value={row.slot} disabled={running} onChange={(e) => patch(row.id, { slot: e.target.value as Slot })}>
                    {SLOT_ORDER.map((slot) => <option key={slot} value={slot}>{SLOT_LABELS[slot]}</option>)}
                  </select>
                </label>
              </li>
            ))}
          </ul>
          {pages > 1 && (
            <div className={styles.inline}>
              <button type="button" className={styles.btn} disabled={page === 0} onClick={() => setPage(page - 1)}>Anterior</button>
              <span className={styles.hint}>Página {page + 1} de {pages}</span>
              <button type="button" className={styles.btn} disabled={page >= pages - 1} onClick={() => setPage(page + 1)}>Siguiente</button>
            </div>
          )}

          <h2>3. Opciones y subida</h2>
          <div className={styles.grid2}>
            <label className={styles.field}>
              <span className={styles.label}>Categoría de los productos nuevos</span>
              <select className={styles.input} value={categoryId} onChange={(e) => setCategoryId(e.target.value)} disabled={running}>
                <option value="">Sin categoría (la elijo después)</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </label>
            <label className={styles.field}>
              <span className={styles.label}>Género de los productos nuevos</span>
              <select className={styles.input} value={gender} onChange={(e) => setGender(e.target.value as Gender)} disabled={running}>
                {(Object.keys(GENDER_LABELS) as Gender[]).map((g) => <option key={g} value={g}>{GENDER_LABELS[g]}</option>)}
              </select>
            </label>
            <label className={`${styles.check} ${styles.span2}`}><input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} disabled={running} /> Mostrar en la tienda los productos nuevos al terminar (si no, quedan como borrador)</label>
            <label className={`${styles.check} ${styles.span2}`}><input type="checkbox" checked={skipExisting} onChange={(e) => setSkipExisting(e.target.checked)} disabled={running} /> Omitir imágenes que el producto ya tiene (recomendado para retomar una carga)</label>
          </div>
          <p className={styles.hint}>Los productos nuevos se crean con el nombre que escribiste (o «Producto CODIGO»). El precio y el resto de datos se completan después desde la lista de productos.</p>
          <div className={styles.formActions}>
            <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} disabled={running} onClick={() => void start(rows)}>{running ? "Subiendo…" : `Subir ${rows.length} imágenes`}</button>
            {running && <button type="button" className={`${styles.btn} ${styles.btnDanger}`} onClick={() => abort.current?.abort()}>Cancelar</button>}
          </div>
        </div>
      )}

      {progress && (
        <div className={styles.card} aria-live="polite">
          <h2>{progress.phase === "done" ? "Carga terminada" : progress.phase === "cancelled" ? "Carga cancelada" : progress.phase === "preparing" ? "Preparando productos…" : "Subiendo imágenes…"}</h2>
          <progress className={styles.progress} max={100} value={percent} aria-label="Avance de la carga" />
          <ul className={styles.summary}>
            <li><strong>{progress.done}</strong> de {progress.total} subidas</li>
            {progress.skipped > 0 && <li><strong>{progress.skipped}</strong> ya existían</li>}
            {progress.createdProducts > 0 && <li><strong>{progress.createdProducts}</strong> productos nuevos</li>}
            {progress.createdColors > 0 && <li><strong>{progress.createdColors}</strong> colores nuevos</li>}
            {progress.failed.length > 0 && <li className={styles.errorText}><strong>{progress.failed.length}</strong> con error</li>}
          </ul>
          {progress.current.length > 0 && <p className={styles.hint}>En proceso: {progress.current.join(" · ")}</p>}
          {progress.failed.length > 0 && (
            <ul className={styles.failures}>
              {progress.failed.slice(0, 50).map((f, i) => <li key={`${f.name}-${i}`}><strong>{f.name}</strong>: {f.message}</li>)}
              {progress.failed.length > 50 && <li>…y {progress.failed.length - 50} más</li>}
            </ul>
          )}
          {!running && (
            <div className={styles.formActions}>
              {failedRows.length > 0 && <button type="button" className={styles.btn} onClick={() => void start(failedRows)}>Reintentar las {failedRows.length} que fallaron</button>}
              <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} onClick={onDone}>Ver productos</button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
