"use client";

import { useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import { runBulk, type BulkProgress } from "../lib/bulk";
import { groupUploads } from "../lib/filenames";
import { makeSlotFiles } from "../lib/imageCompress";
import { fetchGeneratedCatalogSummary, importGeneratedCatalog } from "../lib/importGeneratedCatalog";
import { GENDER_LABELS, type Gender } from "../types";
import type { AdminContext } from "./context";
import styles from "./Admin.module.css";

const IMAGE = /\.(jpe?g|png|webp)$/i;
const FOLDER_ATTRS = { webkitdirectory: "", directory: "" } as Record<string, string>;

export function BulkUpload({ ctx, onDone }: { ctx: AdminContext; onDone: () => void }) {
  const { api, categories, notify, reloadCategories } = ctx;
  const [files, setFiles] = useState<File[]>([]);
  const [aiSummary, setAiSummary] = useState<{ readyModels: number; uniqueModels: number; generatedImages: number; totalPages: number } | null>(null);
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

  const plan = useMemo(() => {
    const { groups, rejected, duplicates } = groupUploads(files.map((f) => f.name));
    const colors = [...groups.values()].reduce((n, g) => n + g.colors.size, 0);
    const missingFront = [...groups.values()].flatMap((g) => [...g.colors].filter(([, s]) => s.front === undefined).map(([c]) => `${g.code} · ${c}`));
    return { products: groups.size, colors, rejected: rejected.length, duplicates: duplicates.length, missingFront };
  }, [files]);

  function addFiles(list: FileList | File[] | null) {
    if (!list || running) return;
    const images = [...list].filter((f) => IMAGE.test(f.name));
    setFiles(images);
    setProgress(null);
    if (images.length === 0) notify("No se encontraron imágenes JPG, PNG o WebP", "error");
  }
  function drop(event: DragEvent) {
    event.preventDefault();
    setOver(false);
    addFiles(event.dataTransfer.files);
  }

  useEffect(() => {
    let alive = true;
    void fetchGeneratedCatalogSummary().then((res) => {
      if (alive && res && res.generatedImages > 0) {
        setAiSummary({
          readyModels: res.readyModels,
          uniqueModels: res.uniqueModels,
          generatedImages: res.generatedImages,
          totalPages: res.totalPages,
        });
      }
    });
    return () => { alive = false; };
  }, []);

  async function startAiImport() {
    if (running) return;
    abort.current = new AbortController();
    setRunning(true);
    try {
      const result = await importGeneratedCatalog({
        api,
        compress: makeSlotFiles,
        skipExisting,
        onProgress: setProgress,
        signal: abort.current.signal,
      });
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

  async function start(list: File[]) {
    if (running || list.length === 0) return;
    abort.current = new AbortController();
    setRunning(true);
    try {
      const result = await runBulk({
        api, files: list, compress: makeSlotFiles, onProgress: setProgress, signal: abort.current.signal,
        options: { categoryId: categoryId || null, gender, active, skipExisting },
      });
      if (result.phase === "done") notify(`Carga terminada: ${result.done} imágenes subidas${result.failed.length ? `, ${result.failed.length} con error` : ""}`, result.failed.length ? "error" : "ok");
    } finally {
      setRunning(false);
    }
  }

  const failedFiles = progress?.failed.map((f) => f.file).filter((f): f is File => !!f) ?? [];
  const percent = progress && progress.total > 0 ? Math.round(((progress.done + progress.failed.filter((f) => f.file).length) / progress.total) * 100) : 0;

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
        <p className={styles.hint}>Nombra cada archivo así: <strong>CODIGO_color_lado.jpg</strong>. El lado puede ser <em>frente</em>, <em>espalda</em> o <em>ficha</em>. Si el producto tiene un solo color, omite el color: <strong>QB-0123_frente.jpg</strong>.</p>
        <p className={styles.hint}>Ejemplos: QB-0123_azul_frente.jpg · QB-0123_azul_espalda.jpg · QB-0123_azul_ficha.jpg · QB-0200_frente.jpg</p>
        <div className={`${styles.dropZone} ${over ? styles.slotOver : ""}`} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={drop}>
          <p>Arrastra aquí las fotos o una carpeta</p>
          <div className={styles.inline}>
            <button type="button" className={styles.btn} disabled={running} onClick={() => filesInput.current?.click()}>Elegir fotos</button>
            <button type="button" className={styles.btn} disabled={running} onClick={() => folderInput.current?.click()}>Elegir carpeta</button>
          </div>
        </div>
        <input ref={filesInput} type="file" multiple accept="image/jpeg,image/png,image/webp" className={styles.hidden} aria-label="Elegir fotos" onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
        <input ref={folderInput} type="file" multiple className={styles.hidden} aria-label="Elegir carpeta" {...FOLDER_ATTRS} onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
      </div>

      {files.length > 0 && (
        <div className={styles.card}>
          <h2>2. Revisa y comienza</h2>
          <ul className={styles.summary}>
            <li><strong>{files.length}</strong> imágenes</li>
            <li><strong>{plan.products}</strong> productos</li>
            <li><strong>{plan.colors}</strong> colores</li>
            {plan.rejected > 0 && <li className={styles.errorText}><strong>{plan.rejected}</strong> con nombre no válido</li>}
            {plan.duplicates > 0 && <li className={styles.errorText}><strong>{plan.duplicates}</strong> repetidas</li>}
          </ul>
          {plan.missingFront.length > 0 && <p className={styles.hint}>Sin foto delantera: {plan.missingFront.slice(0, 6).join(", ")}{plan.missingFront.length > 6 ? ` y ${plan.missingFront.length - 6} más` : ""}. Se cargarán igual.</p>}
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
          <p className={styles.hint}>Los productos nuevos se crean con el nombre «Producto CODIGO». Después puedes ponerles nombre y precio desde la lista de productos.</p>
          <div className={styles.formActions}>
            <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} disabled={running} onClick={() => void start(files)}>{running ? "Subiendo…" : `Subir ${files.length} imágenes`}</button>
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
              {failedFiles.length > 0 && <button type="button" className={styles.btn} onClick={() => void start(failedFiles)}>Reintentar las {failedFiles.length} que fallaron</button>}
              <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} onClick={onDone}>Ver productos</button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
