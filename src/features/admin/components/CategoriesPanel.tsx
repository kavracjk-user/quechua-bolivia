"use client";

import { useState, type FormEvent } from "react";
import type { Category } from "../types";
import { errorMessage, type AdminContext } from "./context";
import styles from "./Admin.module.css";

function CategoryRow({ ctx, category }: { ctx: AdminContext; category: Category }) {
  const { api, notify, confirm, reloadCategories } = ctx;
  const [name, setName] = useState(category.name);
  const [busy, setBusy] = useState(false);
  const changed = name.trim() !== category.name && name.trim().length >= 2;

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!changed || busy) return;
    setBusy(true);
    try {
      await api.renameCategory(category.id, name);
      notify("Nombre actualizado. Pulsa «Publicar cambios» para verlo en la tienda.");
      reloadCategories();
    } catch (e) { notify(errorMessage(e), "error"); } finally { setBusy(false); }
  }

  async function remove() {
    const yes = await confirm({ title: "Eliminar categoría", message: `Se eliminará la categoría "${category.name}". Solo se puede si no tiene productos.`, confirmLabel: "Eliminar categoría", danger: true });
    if (!yes) return;
    try { await api.deleteCategory(category.id); notify("Categoría eliminada"); reloadCategories(); } catch (e) { notify(errorMessage(e), "error"); }
  }

  return (
    <form className={styles.categoryRow} onSubmit={(event) => void save(event)}>
      <label className={styles.field}>
        <span className="sr-only">Nombre de la categoría {category.name}</span>
        <input className={styles.input} value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
      </label>
      <button type="submit" className={`${styles.btn} ${styles.btnPrimary}`} disabled={!changed || busy}>Guardar nombre</button>
      <button type="button" className={`${styles.btn} ${styles.btnDanger}`} onClick={() => void remove()}>Eliminar</button>
    </form>
  );
}

export function CategoriesPanel({ ctx }: { ctx: AdminContext }) {
  const { api, categories, notify, reloadCategories } = ctx;
  const [newName, setNewName] = useState("");
  const [creating, setCreating] = useState(false);

  async function create(event: FormEvent) {
    event.preventDefault();
    if (creating || newName.trim().length < 2) return;
    setCreating(true);
    try {
      await api.createCategory(newName);
      setNewName("");
      notify("Categoría creada");
      reloadCategories();
    } catch (e) { notify(errorMessage(e), "error"); } finally { setCreating(false); }
  }

  return (
    <section aria-labelledby="cat-title">
      <div className={styles.pageHead}><h1 id="cat-title">Categorías</h1></div>
      <div className={styles.card}>
        <h2>Nombres de las categorías</h2>
        <p className={styles.hint}>Cambiar el nombre no mueve ni afecta a los productos: siguen dentro de la misma categoría, con el nombre nuevo. Después pulsa «Publicar cambios» para verlo en la tienda.</p>
        <div className={styles.categoryList}>
          {categories.length === 0 && <p className={styles.hint}>Todavía no hay categorías.</p>}
          {categories.map((category) => <CategoryRow key={`${category.id}-${category.name}`} ctx={ctx} category={category} />)}
        </div>
      </div>
      <div className={styles.card}>
        <h2>Nueva categoría</h2>
        <p className={styles.hint}>Crea una nueva solo para productos que no encajen en ninguna de las anteriores.</p>
        <form className={styles.categoryRow} onSubmit={(event) => void create(event)}>
          <label className={styles.field}>
            <span className="sr-only">Nombre de la nueva categoría</span>
            <input className={styles.input} value={newName} onChange={(e) => setNewName(e.target.value)} maxLength={60} placeholder="Ej. Camping" />
          </label>
          <button type="submit" className={`${styles.btn} ${styles.btnPrimary}`} disabled={creating || newName.trim().length < 2}>Crear categoría</button>
        </form>
      </div>
    </section>
  );
}
