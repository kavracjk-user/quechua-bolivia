"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createAdminApi } from "../api";
import type { Category } from "../types";
import { errorMessage, type AdminContext, type ConfirmOptions } from "./context";
import { ConfirmDialog } from "./ConfirmDialog";
import { BulkUpload } from "./BulkUpload";
import { LoginForm } from "./LoginForm";
import { ProductEditor } from "./ProductEditor";
import { ProductList } from "./ProductList";
import { CategoriesPanel } from "./CategoriesPanel";
import { SettingsPanel } from "./SettingsPanel";
import styles from "./Admin.module.css";

type View = { name: "list" } | { name: "edit"; id: string | null } | { name: "bulk" } | { name: "categories" } | { name: "settings" };

export function AdminApp() {
  const api = useMemo(() => createAdminApi(), []);
  const [auth, setAuth] = useState<"checking" | "out" | "in">("checking");
  const [view, setView] = useState<View>({ name: "list" });
  const [categories, setCategories] = useState<Category[]>([]);
  const [notice, setNotice] = useState<{ text: string; kind: "ok" | "error" } | null>(null);
  const [publishing, setPublishing] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const [dialog, setDialog] = useState<{ options: ConfirmOptions; resolve: (value: boolean) => void } | null>(null);

  const confirm = useCallback((options: ConfirmOptions) => new Promise<boolean>((resolve) => setDialog({ options, resolve })), []);
  const answer = useCallback((value: boolean) => {
    setDialog((current) => { current?.resolve(value); return null; });
  }, []);

  const notify = useCallback((text: string, kind: "ok" | "error" = "ok") => {
    setNotice({ text, kind });
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setNotice(null), 5000);
  }, []);

  const reloadCategories = useCallback(() => {
    api.listCategories().then(setCategories).catch((e) => notify(errorMessage(e), "error"));
  }, [api, notify]);

  useEffect(() => {
    let cancelled = false;
    api.me().then((ok) => { if (!cancelled) setAuth(ok ? "in" : "out"); }).catch(() => { if (!cancelled) setAuth("out"); });
    return () => { cancelled = true; };
  }, [api]);

  useEffect(() => {
    if (auth !== "in") return;
    let cancelled = false;
    api.listCategories().then((c) => { if (!cancelled) setCategories(c); }).catch(() => {});
    return () => { cancelled = true; };
  }, [api, auth]);

  const backToList = useCallback(() => setView({ name: "list" }), []);
  const ctx: AdminContext = { api, categories, notify, reloadCategories, confirm };

  async function publish() {
    setPublishing(true);
    try {
      const { products } = await api.publish();
      notify(`Cambios publicados. La tienda muestra ${products} ${products === 1 ? "producto" : "productos"}.`);
    } catch (e) { notify(errorMessage(e), "error"); } finally { setPublishing(false); }
  }

  async function logout() {
    await api.logout().catch(() => {});
    setAuth("out");
  }

  if (auth === "checking") return <main className={styles.shell}><p className={styles.hint} role="status">Cargando…</p></main>;
  if (auth === "out") return <main className={styles.shell}><LoginForm api={api} onSuccess={() => setAuth("in")} /></main>;

  return (
    <div className={styles.shell}>
      {api.mode === "demo" && <div className={styles.demoBanner}>MODO DEMOSTRACIÓN · los datos se guardan solo en este navegador y no se muestran en la tienda</div>}
      <header className={styles.header}>
        <span className={styles.brand}>QUECHUA BOLIVIA <small>Panel</small></span>
        <nav className={styles.nav} aria-label="Secciones del panel">
          <button type="button" className={styles.navBtn} aria-current={view.name === "list" || view.name === "edit" ? "page" : undefined} onClick={backToList}>Productos</button>
          <button type="button" className={styles.navBtn} aria-current={view.name === "bulk" ? "page" : undefined} onClick={() => setView({ name: "bulk" })}>Carga masiva</button>
          <button type="button" className={styles.navBtn} aria-current={view.name === "categories" ? "page" : undefined} onClick={() => setView({ name: "categories" })}>Categorías</button>
          <button type="button" className={styles.navBtn} aria-current={view.name === "settings" ? "page" : undefined} onClick={() => setView({ name: "settings" })}>Ajustes</button>
        </nav>
        <div className={styles.headerActions}>
          <Link href="/" prefetch={false} className={`${styles.btn} ${styles.btnGhost}`}>← Ver tienda</Link>
          <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} onClick={publish} disabled={publishing}>{publishing ? "Publicando…" : "Publicar cambios"}</button>
          <button type="button" className={`${styles.btn} ${styles.btnGhost}`} onClick={logout}>Salir</button>
        </div>
      </header>
      {dialog && <ConfirmDialog options={dialog.options} onResolve={answer} />}
      {notice && <div role={notice.kind === "error" ? "alert" : "status"} className={`${styles.notice} ${notice.kind === "error" ? styles.noticeError : ""}`}>{notice.text}</div>}
      <main className={styles.main}>
        {view.name === "list" && <ProductList ctx={ctx} onEdit={(id) => setView({ name: "edit", id })} />}
        {view.name === "edit" && <ProductEditor key={view.id ?? "nuevo"} ctx={ctx} id={view.id} onBack={backToList} />}
        {view.name === "bulk" && <BulkUpload ctx={ctx} onDone={backToList} />}
        {view.name === "categories" && <CategoriesPanel ctx={ctx} />}
        {view.name === "settings" && <SettingsPanel ctx={ctx} />}
      </main>
    </div>
  );
}
