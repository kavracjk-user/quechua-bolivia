"use client";

import Image from "next/image";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, ArrowUpRight, Backpack, Footprints, Mountain, Shirt, Tag, Tent, Wind } from "lucide-react";
import { categories, getCategoryName } from "@/data/categories";
import { matchesCatalogSearch, productToSearchable } from "@/features/catalog/lib/search";
import type { Product } from "@/features/catalog/types/product";
import { formatCurrency } from "@/lib/formatCurrency";
import { useStore } from "@/features/catalog/store/StoreProvider";
import { WhatsAppButton } from "@/features/contact/components/ContactProvider";
import styles from "./Catalog.module.css";

// enlace normal (recarga la página): la vista previa IA se decide al leer la dirección
const BASE_COLLECTION_HREF = "/#coleccion";
const ProductViewer = dynamic(() => import("./ProductViewer").then((module) => module.ProductViewer));

function PantsIcon({ size = 24, strokeWidth = 1.5 }: { size?: number; strokeWidth?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 3h12l2 18h-6l-2-11-2 11H4L6 3Zm0 4h12M12 3v5" /></svg>;
}
const categoryIcons = { jacket: Shirt, wind: Wind, pants: PantsIcon, footprints: Footprints, backpack: Backpack, tent: Tent };

const PAGE_SIZE = 24;

const GENDER_FILTERS = [["mujer", "Mujer"], ["varon", "Varón"], ["unisex", "Unisex"]] as const;

export function Catalog({ products: sampleProducts }: { products: Product[] }) {
  const store = useStore();
  const products = store.products ?? sampleProducts;
  const storeCategories = store.categories;
  const filterCategories = useMemo(() => {
    if (!storeCategories) return categories.map((item) => ({ id: item.id as string, name: item.name as string }));
    const used = new Set(products.map((product) => product.categoryId));
    return storeCategories.filter((item) => used.has(item.id));
  }, [storeCategories, products]);
  /** Con datos del panel, las tarjetas son las categorías que realmente tienen productos, con la foto de uno de ellos. */
  const categoryCards = useMemo(() => {
    if (!storeCategories) return categories.map((item) => ({ id: item.id as string, name: item.name as string, image: item.image as string, icon: item.icon as keyof typeof categoryIcons | "tag", fromStore: false }));
    return filterCategories.map((item) => ({ id: item.id, name: item.name, image: products.find((product) => product.categoryId === item.id)?.thumbnail ?? "", icon: "tag" as const, fromStore: true }));
  }, [storeCategories, filterCategories, products]);
  const [category, setCategory] = useState("todos");
  const [gender, setGender] = useState("todos");
  const [colorFilter, setColorFilter] = useState("todos");
  const [query, setQuery] = useState("");
  const [isAiCatalog, setIsAiCatalog] = useState(false);
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const activeProducts = useMemo(() => products.filter((product) => product.active), [products]);
  const genders = GENDER_FILTERS.filter(([id]) => activeProducts.some((product) => product.gender === id));
  const colorOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const product of activeProducts) for (const variant of product.colorVariants ?? []) counts.set(variant.name, (counts.get(variant.name) ?? 0) + 1);
    return [...counts].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([name]) => name);
  }, [activeProducts]);
  const visibleProducts = useMemo(() => {
    return activeProducts.filter((product) => (
      (category === "todos" || product.categoryId === category)
      && (gender === "todos" || product.gender === gender || product.gender === "unisex")
      && (colorFilter === "todos" || product.colorVariants?.some((variant) => variant.name === colorFilter))
      && matchesCatalogSearch(productToSearchable(product, getCategoryName(product.categoryId)), query)
    ));
  }, [activeProducts, category, gender, colorFilter, query]);
  const renderedProducts = visibleProducts.slice(0, visibleLimit);
  const remainingCount = Math.max(0, visibleProducts.length - renderedProducts.length);
  useEffect(() => {
    const updateFromUrl = () => {
      const params = new URLSearchParams(window.location.search);
      setIsAiCatalog(params.get("catalogo") === "ia");
      const value = params.get("categoria");
      if (value && (storeCategories ? filterCategories : categories).some((item) => item.id === value)) setCategory(value);
      else setCategory("todos");

      const productSlug = params.get("producto");
      if (productSlug) {
        // el enlace compartido usa el código del producto (QB-0001); también se acepta el slug
        const key = productSlug.slice(0, 80).toLowerCase();
        const matched = products.find((item) => item.active && (item.slug === productSlug || item.id.toLowerCase() === key)) ?? null;
        setSelectedProduct(matched);
        if (matched) store.ensureDetail(matched.id);
        // la cubierta de "abriendo producto" se quita al abrirse el visor (ver ProductViewer) o cuando ya no se esperan más datos
        if (!matched && !store.loading) document.documentElement.removeAttribute("data-abriendo");
      } else {
        setSelectedProduct(null);
        document.documentElement.removeAttribute("data-abriendo");
      }
    };
    updateFromUrl();
    window.addEventListener("popstate", updateFromUrl);
    return () => { window.removeEventListener("popstate", updateFromUrl); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [products, filterCategories, storeCategories, store.loading]);
  function openProduct(product: Product) {
    setSelectedProduct(product);
    store.ensureDetail(product.id);
    const url = new URL(window.location.href);
    url.searchParams.set("producto", product.slug);
    window.history.replaceState(null, "", url);
  }
  function closeProduct() {
    setSelectedProduct(null);
    const url = new URL(window.location.href);
    url.searchParams.delete("producto");
    window.history.replaceState(null, "", url);
  }
  function syncProductUrl(product: Product) {
    store.ensureDetail(product.id);
    const url = new URL(window.location.href);
    url.searchParams.set("producto", product.slug);
    window.history.replaceState(null, "", url);
  }
  function changeFilter(setter: (value: string) => void, value: string) {
    setter(value);
    setVisibleLimit(PAGE_SIZE);
  }
  function selectCategory(id: string, scroll = false) {
    setCategory(id);
    setVisibleLimit(PAGE_SIZE);
    const url = new URL(window.location.href);
    if (id === "todos") url.searchParams.delete("categoria"); else url.searchParams.set("categoria", id);
    if (scroll) url.hash = "coleccion";
    window.history.replaceState(null, "", url);
    if (scroll) document.getElementById("coleccion")?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }
  return <>
    <section id="categorias" className={styles.categoriesSection} aria-labelledby="categories-title">
      <div className="container">
        <div className={styles.categoriesHeading}><p className="eyebrow">ENCUENTRA TU EQUIPO</p><h2 id="categories-title" className="section-title">Equípate para tu próxima aventura<span>.</span></h2><p>Cada camino es diferente. Tu equipo también.</p></div>
        <div className={styles.categories}>
          {categoryCards.map((item, index) => {
            const Icon = item.icon === "tag" ? Tag : categoryIcons[item.icon];
            const number = String(index + 1).padStart(2, "0");
            return <button type="button" key={item.id} className={`${styles.categoryCard} ${item.fromStore ? styles.categoryStore : ""} ${category === item.id ? styles.categoryActive : ""}`} onClick={() => selectCategory(item.id, true)} aria-label={`Explorar ${item.name}`}>
              <span className={styles.categoryNumber} aria-hidden="true">{number}</span>
              {item.image && <Image src={item.image} alt="" fill sizes="(max-width: 600px) 42vw, (max-width: 900px) 28vw, 16vw" unoptimized={item.fromStore} className={item.fromStore ? styles.categoryProductImage : item.id === "camping" ? styles.campingImage : styles.categoryImage} />}
              <span className={styles.categoryShade} />
              <span className={styles.categoryName}><Icon size={23} strokeWidth={1.25} />{item.name}</span>
              <ArrowUpRight size={15} className={styles.categoryArrow} />
            </button>;
          })}
        </div>
      </div>
    </section>
    <section id="coleccion" className={styles.catalogSection} aria-labelledby="catalog-title">
      <div className="container">
        <div className={styles.catalogHeading}><div><p className="eyebrow">LA MONTAÑA TE ESPERA</p><h2 id="catalog-title" className="section-title">Nuestros productos<span>.</span></h2></div><span className={styles.collectionNote}>Equipo para escribir tu próxima historia <ArrowUpRight size={16} /></span></div>
        <div className={styles.filterBar}>
          <div className={styles.filters} role="group" aria-label="Filtrar productos por categoría">
            <button type="button" aria-pressed={category === "todos"} onClick={() => selectCategory("todos")}>Ver todos</button>
            {filterCategories.map((item) => <button type="button" key={item.id} aria-pressed={category === item.id} onClick={() => selectCategory(item.id)}>{item.name}</button>)}
          </div>
          <span className={styles.productCount} role="status">{visibleProducts.length} {visibleProducts.length === 1 ? "producto" : "productos"}</span>
        </div>
        <div className={styles.extraFilters}>
          <label className={styles.searchBox}>
            <span className="sr-only">Buscar por tipo de prenda, nombre, marca o código</span>
            <input
              type="search"
              placeholder="Buscar prenda, tipo, marca o código (ej. casaca, calzado, Quechua)…"
              value={query}
              onChange={(event) => changeFilter(setQuery, event.target.value)}
            />
          </label>
          {genders.length > 0 && <div className={styles.filters} role="group" aria-label="Filtrar por género">
            <button type="button" aria-pressed={gender === "todos"} onClick={() => changeFilter(setGender, "todos")}>Todos</button>
            {genders.map(([id, label]) => <button type="button" key={id} aria-pressed={gender === id} onClick={() => changeFilter(setGender, id)}>{label}</button>)}
          </div>}
          {colorOptions.length > 1 && <label className={styles.colorSelect}><span className="sr-only">Filtrar por color</span>
            <select value={colorFilter} onChange={(event) => changeFilter(setColorFilter, event.target.value)}>
              <option value="todos">Todos los colores</option>
              {colorOptions.map((name) => <option key={name} value={name}>{name}</option>)}
            </select>
          </label>}
          {/* la vista previa del catálogo IA solo se abre desde el panel (?catalogo=ia); el visitante no ve el botón */}
          {isAiCatalog && (
            <a href={BASE_COLLECTION_HREF} className={`${styles.catalogModeLink} ${styles.catalogModeActive}`}>
              Ver colección base
              <ArrowUpRight size={14} aria-hidden="true" />
            </a>
          )}
        </div>
        {visibleProducts.length > 0 ? <>
          <div className={styles.grid}>
            {renderedProducts.map((product, idx) => <article key={product.id} className={styles.productCard}>
              <button className={styles.productVisual} onClick={() => openProduct(product)} aria-label={`Ver detalles de ${product.name}`} aria-haspopup="dialog">
                <span className={styles.productCode}>{product.id}</span>
                <Image src={product.thumbnail ?? product.imageFront ?? product.showcaseImage} alt={product.name} width={440} height={520} sizes="(max-width: 600px) 45vw, (max-width: 1100px) 30vw, 16vw" loading={idx < 6 ? "eager" : "lazy"} unoptimized={Boolean(store.products)} className={`${styles.cardImage} ${store.products ? styles.cardImageBlend : ""}`} />
                <span className={styles.viewDetails}>Ver detalles <ArrowUpRight size={14} /></span>
              </button>
              <div className={styles.cardCopy}>
                <p className={styles.cardCategory}>{getCategoryName(product.categoryId)}</p>
                <h3><button onClick={() => openProduct(product)} aria-haspopup="dialog">{product.name}</button></h3>
                {(product.colorVariants?.length ?? 0) > 1 && <ul className={styles.swatches} aria-label="Colores disponibles">{product.colorVariants!.slice(0, 5).map((variant) => <li key={variant.id} title={variant.name} style={{ background: variant.hex }} />)}</ul>}
                <div className={styles.cardBottom}><span>{product.priceOriginal && product.price !== null && product.priceOriginal > product.price && <s className={styles.oldPrice}>{formatCurrency(product.priceOriginal)}</s>} {formatCurrency(product.price)}</span><WhatsAppButton product={product} className={styles.whatsappIcon} compact /></div>
              </div>
            </article>)}
          </div>
          {remainingCount > 0 && (
            <div className={styles.loadMoreWrap}>
              <button type="button" className="button button-dark" onClick={() => setVisibleLimit((prev) => prev + PAGE_SIZE)}>
                Ver más productos ({remainingCount} restantes)
              </button>
            </div>
          )}
        </> : <div className={styles.empty}>
          <Tent size={42} strokeWidth={1} /><p className="eyebrow">LA AVENTURA CONTINÚA</p><h3>Estamos preparando nuevos caminos.</h3><p>{category === "todos" && !query ? "Aún no hay productos en la colección." : "No encontramos productos con esos filtros."} Consulta con nosotros por el equipo que buscas.</p><div><WhatsAppButton>{category === "todos" ? "Consultar por WhatsApp" : `Consultar por ${getCategoryName(category).toLowerCase()}`}</WhatsAppButton><button className={styles.resetFilter} onClick={() => { setQuery(""); setGender("todos"); setColorFilter("todos"); selectCategory("todos"); }}>Ver todos los productos <ArrowRight size={14} /></button></div>
        </div>}
        <div className={styles.catalogFoot}><Mountain size={16} strokeWidth={1.4} /><p>¿Encontraste tu próximo compañero de aventura? <span>Consulta los detalles con nosotros.</span></p><span>EXPLORA. EQUÍPATE. SAL.</span></div>
      </div>
    </section>
    {selectedProduct && <ProductViewer products={activeProducts} initialProductId={selectedProduct.id} onClose={closeProduct} onProductChange={syncProductUrl} />}
  </>;
}
