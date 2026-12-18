"use client";

import { useEffect, useState, type FormEvent } from "react";
import { GENDER_LABELS, type AdminColor, type AdminProduct, type Gender, type Slot } from "../types";
import { errorMessage, type AdminContext } from "./context";
import { ImageSlot } from "./ImageSlot";
import styles from "./Admin.module.css";

interface FormState { name: string; description: string; categoryId: string; gender: Gender; price: string; priceOriginal: string; active: boolean; featured: boolean }
const EMPTY: FormState = { name: "", description: "", categoryId: "", gender: "na", price: "", priceOriginal: "", active: true, featured: false };
const SLOTS: Slot[] = ["front", "back", "left", "right", "spec"];
const DEFAULT_HEX = "#888888";

const toForm = (p: AdminProduct): FormState => ({
  name: p.name, description: p.description, categoryId: p.category ?? "", gender: p.gender,
  price: p.price == null ? "" : String(p.price), priceOriginal: p.priceOriginal == null ? "" : String(p.priceOriginal),
  active: p.active, featured: p.featured,
});

function parsePrice(value: string): number | null {
  const text = value.trim();
  if (!text) return null;
  const n = Number(text.replace(",", "."));
  if (!Number.isInteger(n) || n < 0) throw new Error("El precio debe ser un número entero en Bs, sin decimales");
  return n;
}

function ColorCard({ ctx, color, onPatch, onRemove }: { ctx: AdminContext; color: AdminColor; onPatch: (id: number, patch: Partial<AdminColor>) => void; onRemove: (id: number) => void }) {
  const { api, notify, confirm } = ctx;
  const [name, setName] = useState(color.name);
  const [hex, setHex] = useState(color.hex ?? DEFAULT_HEX);
  const [sizes, setSizes] = useState(color.sizes.join(", "));
  const dirty = name !== color.name || hex !== (color.hex ?? DEFAULT_HEX) || sizes !== color.sizes.join(", ");

  async function save() {
    try {
      const updated = await api.updateColor(color.id, { name, hex, sizes });
      onPatch(color.id, { name: updated.name, hex: updated.hex, sizes: updated.sizes });
      notify("Color guardado");
    } catch (e) { notify(errorMessage(e), "error"); }
  }
  async function remove() {
    const yes = await confirm({ title: "Eliminar color", message: `Se eliminará el color "${color.name}" y todas sus fotos. Esta acción no se puede deshacer.`, confirmLabel: "Eliminar color", danger: true });
    if (!yes) return;
    try { await api.deleteColor(color.id); onRemove(color.id); } catch (e) { notify(errorMessage(e), "error"); }
  }

  return (
    <div className={styles.colorCard}>
      <div className={styles.colorHead}>
        <label className={styles.field}><span className={styles.label}>Color</span><input className={styles.input} value={name} onChange={(e) => setName(e.target.value)} maxLength={40} /></label>
        <label className={styles.field}><span className={styles.label}>Tono</span><input className={`${styles.input} ${styles.colorInput}`} type="color" value={hex} onChange={(e) => setHex(e.target.value)} /></label>
        <label className={styles.field}><span className={styles.label}>Tallas (separadas por coma)</span><input className={styles.input} value={sizes} onChange={(e) => setSizes(e.target.value)} placeholder="XS, S, M, L" /></label>
        <div className={styles.colorActions}>
          <button type="button" className={`${styles.btn} ${styles.btnSmall}`} disabled={!dirty} onClick={save}>Guardar color</button>
          <button type="button" className={`${styles.btn} ${styles.btnSmall} ${styles.btnDanger}`} onClick={remove}>Eliminar</button>
        </div>
      </div>
      <div className={styles.slots}>
        {SLOTS.map((slot) => (
          <ImageSlot key={slot} api={api} colorId={color.id} slot={slot} token={color[slot]} notify={notify} confirm={confirm} onChange={(token) => onPatch(color.id, { [slot]: token })} />
        ))}
      </div>
    </div>
  );
}

export function ProductEditor({ ctx, id, onBack }: { ctx: AdminContext; id: string | null; onBack: () => void }) {
  const { api, categories, notify, reloadCategories, confirm } = ctx;
  const [product, setProduct] = useState<AdminProduct | null>(null);
  const [loaded, setLoaded] = useState(id === null);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [newColor, setNewColor] = useState("Único");
  const [newHex, setNewHex] = useState(DEFAULT_HEX);
  const [newCategory, setNewCategory] = useState("");

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    api.getProduct(id)
      .then((p) => { if (!cancelled) { setProduct(p); setForm(toForm(p)); setLoaded(true); } })
      .catch((e) => { if (!cancelled) { notify(errorMessage(e), "error"); onBack(); } });
    return () => { cancelled = true; };
  }, [api, id, notify, onBack]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((f) => ({ ...f, [key]: value }));
  const price = Number(form.price), original = Number(form.priceOriginal);
  const discount = form.price && form.priceOriginal && original > price ? Math.round((1 - price / original) * 100) : null;

  async function save(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      const input = {
        name: form.name, description: form.description, categoryId: form.categoryId || null, gender: form.gender,
        price: parsePrice(form.price), priceOriginal: parsePrice(form.priceOriginal), active: form.active, featured: form.featured,
      };
      const saved = product ? await api.updateProduct(product.id, input) : await api.createProduct(input);
      setProduct(saved);
      setForm(toForm(saved));
      notify(product ? "Cambios guardados" : `Producto ${saved.id} creado. Ahora añade un color y sus fotos.`);
    } catch (e) { notify(errorMessage(e), "error"); } finally { setSaving(false); }
  }

  async function removeProduct() {
    if (!product) return;
    const yes = await confirm({ title: "Eliminar producto", message: `Se eliminará "${product.name}" con todos sus colores y fotos. Esta acción no se puede deshacer.`, confirmLabel: "Eliminar producto", danger: true });
    if (!yes) return;
    try { await api.deleteProduct(product.id); notify("Producto eliminado"); onBack(); } catch (e) { notify(errorMessage(e), "error"); }
  }

  async function addColor(event: FormEvent) {
    event.preventDefault();
    if (!product) return;
    try {
      const color = await api.addColor(product.id, { name: newColor, hex: newHex });
      setProduct((p) => (p ? { ...p, colors: [...p.colors, color] } : p));
      setNewColor("");
    } catch (e) { notify(errorMessage(e), "error"); }
  }

  async function addCategory() {
    if (!newCategory.trim()) return;
    try {
      const cat = await api.createCategory(newCategory);
      reloadCategories();
      set("categoryId", cat.id);
      setNewCategory("");
    } catch (e) { notify(errorMessage(e), "error"); }
  }

  const patchColor = (colorId: number, patch: Partial<AdminColor>) =>
    setProduct((p) => (p ? { ...p, colors: p.colors.map((c) => (c.id === colorId ? { ...c, ...patch } : c)) } : p));
  const removeColor = (colorId: number) => setProduct((p) => (p ? { ...p, colors: p.colors.filter((c) => c.id !== colorId) } : p));

  if (!loaded) return <p className={styles.hint} role="status">Cargando…</p>;

  return (
    <section aria-labelledby="editor-title">
      <button type="button" className={`${styles.btn} ${styles.btnGhost}`} onClick={onBack}>← Volver a productos</button>
      <div className={styles.pageHead}>
        <h1 id="editor-title">{product ? product.name : "Nuevo producto"}{product && <span className={styles.count}> · {product.id}</span>}</h1>
      </div>

      <form className={styles.card} onSubmit={save}>
        <h2>Datos del producto</h2>
        <div className={styles.grid2}>
          <label className={`${styles.field} ${styles.span2}`}><span className={styles.label}>Nombre</span><input className={styles.input} value={form.name} onChange={(e) => set("name", e.target.value)} required minLength={2} maxLength={120} /></label>
          <label className={styles.field}>
            <span className={styles.label}>Categoría</span>
            <select className={styles.input} value={form.categoryId} onChange={(e) => set("categoryId", e.target.value)}>
              <option value="">Sin categoría</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
          <label className={styles.field}>
            <span className={styles.label}>Género</span>
            <select className={styles.input} value={form.gender} onChange={(e) => set("gender", e.target.value as Gender)}>
              {(Object.keys(GENDER_LABELS) as Gender[]).map((g) => <option key={g} value={g}>{GENDER_LABELS[g]}</option>)}
            </select>
          </label>
          <div className={`${styles.field} ${styles.span2}`}>
            <span className={styles.label}>¿La categoría no existe? Créala</span>
            <div className={styles.inline}>
              <input className={styles.input} value={newCategory} onChange={(e) => setNewCategory(e.target.value)} placeholder="Ej. Natación" aria-label="Nueva categoría" maxLength={60} />
              <button type="button" className={styles.btn} onClick={addCategory} disabled={!newCategory.trim()}>Crear categoría</button>
            </div>
          </div>
          <label className={styles.field}><span className={styles.label}>Precio actual (Bs)</span><input className={styles.input} inputMode="numeric" value={form.price} onChange={(e) => set("price", e.target.value)} placeholder="Vacío = Consultar precio" /></label>
          <label className={styles.field}><span className={styles.label}>Precio anterior (Bs, tachado)</span><input className={styles.input} inputMode="numeric" value={form.priceOriginal} onChange={(e) => set("priceOriginal", e.target.value)} placeholder="Opcional" /></label>
          {discount != null && <p className={`${styles.hint} ${styles.span2}`}>Descuento: <strong>-{discount}%</strong></p>}
          <p className={`${styles.hint} ${styles.span2}`}>El precio de este campo es el que se muestra en la web, en el QR y en WhatsApp. Si el precio también está dibujado en la imagen de la ficha técnica, vuelve a subir la ficha cuando lo cambies.</p>
          <label className={`${styles.field} ${styles.span2}`}><span className={styles.label}>Descripción (opcional)</span><textarea className={styles.input} rows={3} value={form.description} onChange={(e) => set("description", e.target.value)} maxLength={2000} /></label>
          <label className={styles.check}><input type="checkbox" checked={form.active} onChange={(e) => set("active", e.target.checked)} /> Mostrar en la tienda</label>
          <label className={styles.check}><input type="checkbox" checked={form.featured} onChange={(e) => set("featured", e.target.checked)} /> Destacado</label>
        </div>
        <div className={styles.formActions}>
          <button type="submit" className={`${styles.btn} ${styles.btnPrimary}`} disabled={saving}>{saving ? "Guardando…" : product ? "Guardar cambios" : "Crear producto"}</button>
          {product && <button type="button" className={`${styles.btn} ${styles.btnDanger}`} onClick={removeProduct}>Eliminar producto</button>}
        </div>
      </form>

      {product && (
        <div className={styles.card}>
          <h2>Colores y fotos</h2>
          <p className={styles.hint}>Cada color tiene su parte delantera, trasera, laterales (opcionales) y su ficha técnica. Las imágenes se reducen solas antes de subirse.</p>
          {product.colors.map((c) => <ColorCard key={c.id} ctx={ctx} color={c} onPatch={patchColor} onRemove={removeColor} />)}
          <form className={styles.inline} onSubmit={addColor}>
            <input className={styles.input} value={newColor} onChange={(e) => setNewColor(e.target.value)} placeholder="Nombre del color" aria-label="Nombre del nuevo color" maxLength={40} required />
            <input className={`${styles.input} ${styles.colorInput}`} type="color" value={newHex} onChange={(e) => setNewHex(e.target.value)} aria-label="Tono del nuevo color" />
            <button type="submit" className={styles.btn}>+ Añadir color</button>
          </form>
        </div>
      )}
    </section>
  );
}
