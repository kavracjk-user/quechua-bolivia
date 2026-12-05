"use client";

import Image from "next/image";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { ArrowRight, ArrowUpRight, Backpack, Footprints, Mountain, Shirt, Tent, Wind } from "lucide-react";
import { categories, getCategoryName } from "@/data/categories";
import type { Product } from "@/features/catalog/types/product";
import { formatCurrency } from "@/lib/formatCurrency";
import { WhatsAppButton } from "@/features/contact/components/ContactProvider";
import styles from "./Catalog.module.css";

const ProductViewer = dynamic(() => import("./ProductViewer").then((module) => module.ProductViewer));

function PantsIcon({ size = 24, strokeWidth = 1.5 }: { size?: number; strokeWidth?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 3h12l2 18h-6l-2-11-2 11H4L6 3Zm0 4h12M12 3v5" /></svg>;
}
const categoryIcons = { jacket: Shirt, wind: Wind, pants: PantsIcon, footprints: Footprints, backpack: Backpack, tent: Tent };

const PAGE_SIZE = 24;

export function Catalog({ products }: { products: Product[] }) {
  const [category, setCategory] = useState("todos");
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const activeProducts = products.filter((product) => product.active);
  const visibleProducts = category === "todos" ? activeProducts : activeProducts.filter((product) => product.categoryId === category);
  const renderedProducts = visibleProducts.slice(0, visibleLimit);
  const remainingCount = Math.max(0, visibleProducts.length - renderedProducts.length);
  useEffect(() => {
    const updateFromUrl = () => {
      const params = new URLSearchParams(window.location.search);
      const value = params.get("categoria");
      if (value && categories.some((item) => item.id === value)) setCategory(value);
      else setCategory("todos");

      const productSlug = params.get("producto");
      if (productSlug) {
        const matched = products.find((item) => item.active && item.slug === productSlug) ?? null;
        setSelectedProduct(matched);
      } else {
        setSelectedProduct(null);
      }
    };
    updateFromUrl();
    window.addEventListener("popstate", updateFromUrl);
    return () => { window.removeEventListener("popstate", updateFromUrl); };
  }, [products]);
  function openProduct(product: Product) {
    setSelectedProduct(product);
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
    const url = new URL(window.location.href);
    url.searchParams.set("producto", product.slug);
    window.history.replaceState(null, "", url);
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
          {categories.map((item, index) => {
            const Icon = categoryIcons[item.icon];
            return <button type="button" key={item.id} className={`${styles.categoryCard} ${category === item.id ? styles.categoryActive : ""}`} onClick={() => selectCategory(item.id, true)} aria-label={`Explorar ${item.name}`}>
              <span className={styles.categoryNumber} aria-hidden="true">0{index + 1}</span>
              <Image src={item.image} alt="" fill sizes="(max-width: 600px) 42vw, (max-width: 900px) 28vw, 16vw" className={item.id === "camping" ? styles.campingImage : styles.categoryImage} />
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
            {categories.map((item) => <button type="button" key={item.id} aria-pressed={category === item.id} onClick={() => selectCategory(item.id)}>{item.name}</button>)}
          </div>
          <span className={styles.productCount} role="status">{visibleProducts.length} {visibleProducts.length === 1 ? "producto" : "productos"}</span>
        </div>
        {visibleProducts.length > 0 ? <>
          <div className={styles.grid}>
            {renderedProducts.map((product, idx) => <article key={product.id} className={styles.productCard}>
              <button className={styles.productVisual} onClick={() => openProduct(product)} aria-label={`Ver detalles de ${product.name}`} aria-haspopup="dialog">
                <span className={styles.productCode}>{product.id}</span>
                <Image src={product.thumbnail ?? product.imageFront ?? product.showcaseImage} alt={product.name} width={440} height={520} sizes="(max-width: 600px) 45vw, (max-width: 1100px) 30vw, 16vw" loading={idx < 6 ? "eager" : "lazy"} className={styles.cardImage} />
                <span className={styles.viewDetails}>Ver detalles <ArrowUpRight size={14} /></span>
              </button>
              <div className={styles.cardCopy}>
                <p className={styles.cardCategory}>{getCategoryName(product.categoryId)}</p>
                <h3><button onClick={() => openProduct(product)} aria-haspopup="dialog">{product.name}</button></h3>
                <div className={styles.cardBottom}><span>{formatCurrency(product.price)}</span><WhatsAppButton product={product} className={styles.whatsappIcon} compact /></div>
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
          <Tent size={42} strokeWidth={1} /><p className="eyebrow">LA AVENTURA CONTINÚA</p><h3>Estamos preparando nuevos caminos.</h3><p>Aún no hay productos de {getCategoryName(category).toLowerCase()} en la colección. Consulta con nosotros por el equipo que buscas.</p><div><WhatsAppButton>Consultar por camping</WhatsAppButton><button className={styles.resetFilter} onClick={() => selectCategory("todos")}>Ver todos los productos <ArrowRight size={14} /></button></div>
        </div>}
        <div className={styles.catalogFoot}><Mountain size={16} strokeWidth={1.4} /><p>¿Encontraste tu próximo compañero de aventura? <span>Consulta los detalles con nosotros.</span></p><span>EXPLORA. EQUÍPATE. SAL.</span></div>
      </div>
    </section>
    {selectedProduct && <ProductViewer products={activeProducts} initialProductId={selectedProduct.id} onClose={closeProduct} onProductChange={syncProductUrl} />}
  </>;
}
