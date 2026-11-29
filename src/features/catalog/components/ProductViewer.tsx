"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { AnimatePresence, LazyMotion, m, useMotionValue, useReducedMotion, useSpring } from "motion/react";
import { ArrowLeft, ArrowRight, ArrowUpRight, Maximize2, Minus, Mountain, Plus, ScanLine } from "lucide-react";
import { Modal } from "@/components/ui/Modal/Modal";
import { getCategoryName } from "@/data/categories";
import { WhatsAppButton } from "@/features/contact/components/ContactProvider";
import { formatCurrency } from "@/lib/formatCurrency";
import type { Product } from "@/features/catalog/types/product";
import styles from "./ProductViewer.module.css";

const loadAnimationFeatures = () => import("@/features/showcase/components/motion-features").then((module) => module.default);

function ProductScene({ product }: { product: Product }) {
  const [imageIndex, setImageIndex] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const [size, setSize] = useState("");
  const [color, setColor] = useState("");
  const reduceMotion = useReducedMotion();
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const x = useSpring(pointerX, { stiffness: 110, damping: 26 });
  const y = useSpring(pointerY, { stiffness: 110, damping: 26 });
  const image = product.images[imageIndex] ?? product.showcaseImage;

  function onPointerMove(event: PointerEvent<HTMLButtonElement>) {
    if (event.pointerType !== "mouse" || reduceMotion) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const strength = zoomed ? -100 : 18;
    pointerX.set(((event.clientX - rect.left) / rect.width - .5) * strength);
    pointerY.set(((event.clientY - rect.top) / rect.height - .5) * strength);
  }

  return <m.div className={styles.scene} initial={reduceMotion ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: reduceMotion ? 0 : -8 }} transition={{ duration: reduceMotion ? 0 : .32 }}>
    <div className={styles.copy}>
      <p className={styles.eyebrow}>{getCategoryName(product.categoryId)} <span> / {product.id}</span></p>
      <h2 id="product-detail-title">{product.name}<span>.</span></h2>
      {product.brand && <p className={styles.brand}>{product.brand}</p>}
      <p className={styles.description}>{product.description}</p>
      <WhatsAppButton product={product} selection={{ size, color }} className="button button-primary" />
      <p className={styles.consultNote}>Tu próximo camino empieza con el equipo que eliges.</p>
    </div>

    <div className={`${styles.visual} ${product.categoryId === "calzados" ? styles.footwear : ""}`}>
      <div className={styles.contourClip} aria-hidden="true"><div className={styles.contours} /></div>
      <div className={styles.floor} aria-hidden="true" />
      <span className={styles.visualTop}><ScanLine size={13} /> VISTA DEL PRODUCTO</span>
      <button type="button" className={`${styles.imageButton} ${zoomed ? styles.zoomed : ""}`} aria-label="Ampliar fotografía del producto" aria-pressed={zoomed} onClick={() => { setZoomed(!zoomed); pointerX.set(0); pointerY.set(0); }} onPointerMove={onPointerMove} onPointerLeave={() => { pointerX.set(0); pointerY.set(0); }}>
        <m.div className={styles.parallax} style={{ x: reduceMotion ? 0 : x, y: reduceMotion ? 0 : y }}>
          <div className={styles.imageScale}><Image src={image} alt={product.name} fill sizes="(max-width: 760px) 85vw, (max-width: 1100px) 55vw, 42vw" loading="eager" className={styles.productImage} /></div>
        </m.div>
      </button>
      <div className={styles.visualBottom}><span>{product.id}</span><button type="button" className={styles.zoomButton} onClick={() => { setZoomed(!zoomed); pointerX.set(0); pointerY.set(0); }} aria-label={zoomed ? "Restablecer tamaño de la fotografía" : "Acercar detalles de la fotografía"}>{zoomed ? <Minus size={14} /> : <Plus size={14} />}{zoomed ? "Vista completa" : "Acércate a los detalles"}<Maximize2 size={12} /></button></div>
      <span className="sr-only" role="status">{zoomed ? "Fotografía ampliada. Mueve el cursor para explorar los detalles." : "Fotografía en tamaño completo."}</span>
      {product.images.length > 1 && <div className={styles.gallery} aria-label="Fotografías de este producto">{product.images.map((item, i) => <button type="button" key={item} aria-label={`Fotografía ${i + 1}`} aria-pressed={imageIndex === i} onClick={() => { setImageIndex(i); setZoomed(false); }}><Image src={item} alt="" width={42} height={50} /></button>)}</div>}
    </div>

    <aside className={styles.information} aria-label="Información comercial del producto">
      <div className={styles.priceBlock}><span className={styles.metaLabel}>TU PRÓXIMO EQUIPO</span><p className={styles.price}>{formatCurrency(product.price)}</p><p className={styles.priceNote}>Consulta precio y disponibilidad.</p></div>
      {product.sizes.length > 0 && <fieldset className={styles.options}><legend>Elige tu talla</legend>{product.sizes.map((item) => <button type="button" key={item} aria-pressed={size === item} onClick={() => setSize(size === item ? "" : item)}>{item}</button>)}</fieldset>}
      {product.colors.length > 0 && <fieldset className={styles.options}><legend>Elige tu color</legend>{product.colors.map((item) => <button type="button" key={item} aria-pressed={color === item} onClick={() => setColor(color === item ? "" : item)}>{item}</button>)}</fieldset>}
      <div className={styles.outdoorNote}><Mountain size={33} strokeWidth={.85} /><p>Menos rutina.<br /><strong>Más aventura.</strong></p><span>QUECHUA BOLIVIA</span></div>
    </aside>
  </m.div>;
}

export function ProductViewer({ products, initialProductId, onClose }: { products: Product[]; initialProductId: string; onClose: () => void }) {
  const [index, setIndex] = useState(() => Math.max(0, products.findIndex((product) => product.id === initialProductId)));
  const touch = useRef<{ x: number; y: number } | null>(null);
  const product = products[index];
  const nextProduct = products[(index + 1) % products.length];
  useEffect(() => {
    if (!nextProduct) return;
    const image = new window.Image();
    image.src = nextProduct.showcaseImage;
  }, [nextProduct]);
  if (!product) return null;
  function navigate(step: number) { setIndex((current) => (current + step + products.length) % products.length); }
  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if ((event.target as HTMLElement).closest("input, select, textarea")) return;
    if (event.key === "ArrowRight") { event.preventDefault(); navigate(1); }
    if (event.key === "ArrowLeft") { event.preventDefault(); navigate(-1); }
  }

  return <Modal titleId="product-detail-title" onClose={onClose} immersive>
    <LazyMotion features={loadAnimationFeatures} strict>
      <div className={styles.viewer} onKeyDown={onKeyDown}>
        <header className={styles.header}><Image src="/branding/logo.webp" alt="QUECHUA BOLIVIA" width={169} height={40} /><span>EL EQUIPO. EL CAMINO. TÚ.</span><button type="button" className={styles.back} onClick={onClose}><ArrowLeft size={14} /> Volver a la colección</button></header>
        <div className={styles.navigation}><div><button type="button" aria-label="Producto anterior" onClick={() => navigate(-1)} disabled={products.length < 2}><ArrowLeft size={17} /></button><button type="button" aria-label="Producto siguiente" onClick={() => navigate(1)} disabled={products.length < 2}><ArrowRight size={17} /></button><p><strong>{String(index + 1).padStart(2, "0")}</strong><span> / {String(products.length).padStart(2, "0")}</span></p></div><span>COLECCIÓN OUTDOOR <ArrowUpRight size={12} /></span></div>
        <div className={styles.sceneWrap} onTouchStart={(event) => { touch.current = { x: event.touches[0].clientX, y: event.touches[0].clientY }; }} onTouchEnd={(event) => {
          if (!touch.current) return;
          const dx = event.changedTouches[0].clientX - touch.current.x;
          const dy = event.changedTouches[0].clientY - touch.current.y;
          if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.6) navigate(dx < 0 ? 1 : -1);
          touch.current = null;
        }}>
          <AnimatePresence initial={false} mode="wait"><ProductScene key={product.id} product={product} /></AnimatePresence>
        </div>
        <footer className={styles.footer}><div className={styles.footerTitle}><p>ENCUENTRA TU COMPAÑERO DE AVENTURA</p><span>Explora la colección</span></div><nav className={styles.productNav} aria-label="Modelos de la colección">{products.map((item, i) => <button type="button" key={item.id} aria-label={`Ver ${item.name}`} aria-pressed={index === i} onClick={() => setIndex(i)}><Image src={item.thumbnail ?? item.showcaseImage} alt="" width={65} height={70} /><span>{getCategoryName(item.categoryId)}</span></button>)}</nav><span className={styles.footerSignature}>MÁS ALLÁ<br /><strong>DEL CAMINO.</strong></span></footer>
        <p className="sr-only" aria-live="polite" aria-atomic="true">Producto {index + 1} de {products.length}: {product.name}</p>
      </div>
    </LazyMotion>
  </Modal>;
}
