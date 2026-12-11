"use client";

import Image from "next/image";
import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { AnimatePresence, LazyMotion, m, useMotionValue, useReducedMotion, useSpring } from "motion/react";
import { ArrowLeft, ArrowUpRight, ChevronLeft, ChevronRight, Maximize2, Minus, Plus, RotateCw, ScanLine, FileText } from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo/BrandLogo";
import { Modal } from "@/components/ui/Modal/Modal";
import { getCategoryName } from "@/data/categories";
import type { ColorVariant, Product } from "@/features/catalog/types/product";
import { ProductInfoCards } from "./ProductInfoCards";
import { useStore } from "@/features/catalog/store/StoreProvider";
import { ViewerUiContext, useViewerUi } from "./viewerUi";
import styles from "./ProductViewer.module.css";

const loadAnimationFeatures = () => import("@/features/showcase/components/motion-features").then((module) => module.default);

const DIRECTIONAL_EASE = [0.22, 1, 0.36, 1] as const;

const garmentVariants = {
  enter: ({ dir, reduce }: { dir: number; reduce: boolean }) => ({
    x: reduce ? 0 : dir > 0 ? 72 : -72,
    scale: reduce ? 1 : 0.94,
    opacity: 0,
  }),
  center: {
    x: 0,
    scale: 1,
    opacity: 1,
  },
  exit: ({ dir, reduce }: { dir: number; reduce: boolean }) => ({
    x: reduce ? 0 : dir > 0 ? -72 : 72,
    scale: reduce ? 1 : 0.92,
    opacity: 0,
  }),
};

function getFrontImage(product: Product, activeVariant: ColorVariant | null, imageIndex: number) {
  if (imageIndex === 0) return activeVariant?.imageFront ?? product.imageFront ?? product.showcaseImage;
  return product.images[imageIndex] ?? activeVariant?.imageFront ?? product.imageFront ?? product.showcaseImage;
}

interface ProductSceneProps {
  product: Product;
  direction: number;
  hasNavigated: boolean;
  canNavigate: boolean;
  activeVariant: ColorVariant | null;
  isFlipped: boolean;
  flipCycle: number;
  zoomed: boolean;
  imageIndex: number;
  size: string;
  color: string;
  onNavigate: (step: number) => void;
  onToggleFlip: () => void;
  onToggleZoom: () => void;
  onSelectImage: (index: number) => void;
  onSelectVariant: (variant: ColorVariant) => void;
  onSelectSize: (size: string) => void;
  onSelectColor: (color: string) => void;
  onGoHome: () => void;
}

function ProductScene({
  product,
  direction,
  hasNavigated,
  canNavigate,
  activeVariant,
  isFlipped,
  flipCycle,
  zoomed,
  imageIndex,
  size,
  color,
  onNavigate,
  onToggleFlip,
  onToggleZoom,
  onSelectImage,
  onSelectVariant,
  onSelectSize,
  onSelectColor,
  onGoHome,
}: ProductSceneProps) {
  const reduceMotion = Boolean(useReducedMotion());
  const storeMode = useStore().products !== null;
  const { setFichaOpen } = useViewerUi();
  const tooltipId = useId();
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const x = useSpring(pointerX, { stiffness: 110, damping: 26 });
  const y = useSpring(pointerY, { stiffness: 110, damping: 26 });

  const frontImage = getFrontImage(product, activeVariant, imageIndex);
  const backImage = activeVariant?.imageBack ?? product.imageBack ?? null;
  const hasBackImage = Boolean(backImage);

  function onPointerMove(event: PointerEvent<HTMLButtonElement>) {
    if (event.pointerType !== "mouse" || reduceMotion) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const strength = zoomed ? -100 : 18;
    pointerX.set(((event.clientX - rect.left) / rect.width - 0.5) * strength);
    pointerY.set(((event.clientY - rect.top) / rect.height - 0.5) * strength);
  }

  function resetPointer() {
    pointerX.set(0);
    pointerY.set(0);
  }

  return (
    <m.div
      className={styles.scene}
      initial={false}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: reduceMotion ? 0 : -8 }}
      transition={{ duration: reduceMotion ? 0 : 0.32 }}
    >
      <div className={`${styles.visual} ${product.categoryId === "calzados" ? styles.footwear : ""} ${storeMode ? styles.stageLight : ""}`}>
        <div className={styles.contourClip} aria-hidden="true"><div className={styles.contours} /></div>
        <span className={styles.visualTop}><ScanLine size={13} /> VISTA DEL PRODUCTO</span>

        {canNavigate && (
          <>
            <button
              type="button"
              className={`${styles.stageArrow} ${styles.stageArrowPrev}`}
              aria-label="Producto anterior"
              onClick={() => onNavigate(-1)}
            >
              <ChevronLeft size={20} strokeWidth={1.35} />
            </button>
            <button
              type="button"
              className={`${styles.stageArrow} ${styles.stageArrowNext}`}
              aria-label="Producto siguiente"
              onClick={() => onNavigate(1)}
            >
              <ChevronRight size={20} strokeWidth={1.35} />
            </button>
          </>
        )}

        {storeMode && activeVariant && (
          <div className={styles.thumbColumn} role="group" aria-label="Imágenes del producto">
            <button type="button" aria-label="Ver parte delantera" aria-pressed={!isFlipped} onClick={() => { if (isFlipped) onToggleFlip(); }}>
              <Image src={activeVariant.imageFront} alt="" width={56} height={64} unoptimized />
            </button>
            {activeVariant.imageBack && (
              <button type="button" aria-label="Ver parte trasera" aria-pressed={isFlipped} onClick={() => { if (!isFlipped) onToggleFlip(); }}>
                <Image src={activeVariant.imageBack} alt="" width={56} height={64} unoptimized />
              </button>
            )}
            {activeVariant.specImage && (
              <button type="button" aria-label="Ver ficha técnica" aria-haspopup="dialog" onClick={() => setFichaOpen(true)}>
                <FileText size={22} aria-hidden="true" /><span>Ficha</span>
              </button>
            )}
          </div>
        )}

        <div className={styles.garmentStage}>
          <AnimatePresence initial={false} custom={{ dir: direction, reduce: reduceMotion }}>
            <m.div
              key={product.id}
              custom={{ dir: direction, reduce: reduceMotion }}
              variants={garmentVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: reduceMotion ? 0 : 0.5, ease: DIRECTIONAL_EASE }}
              className={styles.garmentSlide}
            >
              <div
                className={`${styles.floor} ${flipCycle > 0 ? (isFlipped ? styles.floorFlipToBack : styles.floorFlipToFront) : ""}`}
                aria-hidden="true"
              />
              <button
                type="button"
                className={`${styles.imageButton} ${zoomed ? styles.zoomed : ""}`}
                aria-label="Ampliar fotografía del producto"
                aria-pressed={zoomed}
                onClick={() => {
                  onToggleZoom();
                  resetPointer();
                }}
                onPointerMove={onPointerMove}
                onPointerLeave={resetPointer}
              >
                <m.div className={styles.parallax} style={{ x: reduceMotion ? 0 : x, y: reduceMotion ? 0 : y }}>
                  <div className={styles.imageScale}>
                    <div className={styles.flipPerspective}>
                      <div className={`${styles.flipElevate} ${flipCycle > 0 ? (isFlipped ? styles.flipLiftA : styles.flipLiftB) : ""}`}>
                        <div className={`${styles.flipCard} ${isFlipped ? styles.flipCardFlipped : ""}`}>
                          <div className={`${styles.flipFace} ${styles.flipFaceFront}`} aria-hidden={isFlipped}>
                            <AnimatePresence initial={false} mode="sync">
                              <m.div
                                key={frontImage}
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                transition={{ duration: reduceMotion ? 0 : 0.3 }}
                                className={styles.faceMedia}
                              >
                                <Image
                                  src={frontImage}
                                  alt={product.name}
                                  fill
                                  sizes="(max-width: 760px) 75vw, (max-width: 1100px) 52vw, 40vw"
                                  loading="eager"
                                  className={styles.productImage}
                                />
                              </m.div>
                            </AnimatePresence>
                          </div>
                          {backImage && (
                            <div className={`${styles.flipFace} ${styles.flipFaceBack}`} aria-hidden={!isFlipped}>
                              <AnimatePresence initial={false} mode="sync">
                                <m.div
                                  key={backImage}
                                  initial={{ opacity: 0 }}
                                  animate={{ opacity: 1 }}
                                  exit={{ opacity: 0 }}
                                  transition={{ duration: reduceMotion ? 0 : 0.3 }}
                                  className={styles.faceMedia}
                                >
                                  <Image
                                    src={backImage}
                                    alt={`${product.name} — vista trasera`}
                                    fill
                                    sizes="(max-width: 760px) 75vw, (max-width: 1100px) 52vw, 40vw"
                                    loading="eager"
                                    className={styles.productImage}
                                  />
                                </m.div>
                              </AnimatePresence>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </m.div>
              </button>
            </m.div>
          </AnimatePresence>
        </div>

        <div className={styles.flipControl}>
          <button
            type="button"
            className={`${styles.flipButton} ${isFlipped ? styles.flipButtonActive : ""}`}
            onClick={() => {
              if (!hasBackImage) return;
              onToggleFlip();
              resetPointer();
            }}
            disabled={!hasBackImage}
            aria-pressed={hasBackImage ? isFlipped : undefined}
            aria-label={
              !hasBackImage
                ? "Ver parte trasera (vista trasera no disponible)"
                : isFlipped
                  ? "Ver parte delantera"
                  : "Ver parte trasera"
            }
            aria-describedby={!hasBackImage ? tooltipId : undefined}
          >
            <RotateCw
              size={14}
              strokeWidth={1.75}
              className={styles.flipIcon}
              style={reduceMotion ? undefined : { transform: `rotate(${flipCycle * 180}deg)` }}
            />
            <span>{isFlipped ? "Ver parte delantera" : "Ver parte trasera"}</span>
          </button>
          {!hasBackImage && (
            <span id={tooltipId} role="tooltip" className={styles.flipTooltip}>
              Vista trasera disponible próximamente
            </span>
          )}
        </div>

        <div className={styles.visualBottom}>
          <span>{activeVariant?.sku ?? product.id}</span>
          <button
            type="button"
            className={styles.zoomButton}
            onClick={() => {
              onToggleZoom();
              resetPointer();
            }}
            aria-label={zoomed ? "Restablecer tamaño de la fotografía" : "Acercar detalles de la fotografía"}
          >
            {zoomed ? <Minus size={14} /> : <Plus size={14} />}
            {zoomed ? "Vista completa" : "Acércate a los detalles"}
            <Maximize2 size={12} />
          </button>
        </div>
        <span className="sr-only" role="status">
          {zoomed
            ? "Fotografía ampliada. Mueve el cursor para explorar los detalles."
            : isFlipped
              ? "Mostrando parte trasera del producto."
              : "Fotografía en tamaño completo."}
        </span>
        {product.images.length > 1 && (
          <div className={styles.gallery} aria-label="Fotografías de este producto">
            {product.images.map((item, i) => (
              <button
                type="button"
                key={item}
                aria-label={`Fotografía ${i + 1}`}
                aria-pressed={imageIndex === i}
                onClick={() => onSelectImage(i)}
              >
                <Image src={item} alt="" width={42} height={50} />
              </button>
            ))}
          </div>
        )}
      </div>

      <div className={styles.cardsContainer}>
        <ProductInfoCards
          product={product}
          hasNavigated={hasNavigated}
          activeVariant={activeVariant}
          selectedColor={color}
          selectedSize={size}
          frontImage={frontImage}
          backImage={backImage}
          onSelectVariant={onSelectVariant}
          onSelectColor={onSelectColor}
          onSelectSize={onSelectSize}
          onGoHome={onGoHome}
        />
      </div>
    </m.div>
  );
}

export function ProductViewer({
  products,
  initialProductId,
  onClose,
  onProductChange,
}: {
  products: Product[];
  initialProductId: string;
  onClose: () => void;
  onProductChange?: (product: Product) => void;
}) {
  const [[index, direction], setNavState] = useState<[number, number]>(() => [
    Math.max(0, products.findIndex((product) => product.id === initialProductId)),
    1,
  ]);
  const [hasNavigated, setHasNavigated] = useState(false);
  const [isFlipped, setIsFlipped] = useState(false);
  const [fichaOpen, setFichaOpen] = useState(false);
  const [flipCycle, setFlipCycle] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const [imageIndex, setImageIndex] = useState(0);
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(
    () => products[Math.max(0, products.findIndex((product) => product.id === initialProductId))]?.colorVariants?.[0]?.id ?? null,
  );
  const [size, setSize] = useState("");
  const [color, setColor] = useState("");
  const touch = useRef<{ x: number; y: number } | null>(null);
  const viewerRef = useRef<HTMLDivElement>(null);

  const product = products[index];
  const activeVariant =
    product?.colorVariants?.find((variant) => variant.id === selectedVariantId) ??
    product?.colorVariants?.[0] ??
    null;

  useEffect(() => {
    if (product) onProductChange?.(product);
  }, [product, onProductChange]);

  useEffect(() => {
    if (!product) return;
    const targets = [
      product,
      ...(products.length > 1
        ? [
            products[(index + 1) % products.length],
            products[(index - 1 + products.length) % products.length],
          ]
        : []),
    ];
    const seen = new Set<string>();
    for (const item of targets) {
      const variantUrls = (item?.colorVariants ?? []).flatMap((v) => [v.imageFront, v.imageBack]);
      const urls = [item?.imageFront ?? item?.showcaseImage, item?.imageBack, ...variantUrls].filter(
        (src): src is string => Boolean(src),
      );
      for (const src of urls) {
        if (seen.has(src)) continue;
        seen.add(src);
        const image = new window.Image();
        image.src = src;
      }
    }
  }, [index, product, products]);

  const resetForProduct = useCallback((nextProduct?: Product) => {
    setIsFlipped(false);
    setFlipCycle(0);
    setZoomed(false);
    setImageIndex(0);
    setSelectedVariantId(nextProduct?.colorVariants?.[0]?.id ?? null);
    setSize("");
    setColor("");
  }, []);

  const navigate = useCallback((step: number) => {
    if (products.length < 2) return;
    const dir = step >= 0 ? 1 : -1;
    setNavState(([current]) => {
      const nextIdx = (current + step + products.length) % products.length;
      resetForProduct(products[nextIdx]);
      return [nextIdx, dir];
    });
    setHasNavigated(true);
  }, [products, resetForProduct]);

  function selectByIndex(targetIndex: number) {
    if (targetIndex === index) return;
    const dir = targetIndex > index ? 1 : -1;
    setNavState([targetIndex, dir]);
    setHasNavigated(true);
    resetForProduct(products[targetIndex]);
  }

  useEffect(() => {
    function handleWindowKeyDown(event: globalThis.KeyboardEvent) {
      if (event.defaultPrevented) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, select, textarea")) return;
      const viewerDialog = viewerRef.current?.closest("dialog");
      const openDialogs = document.querySelectorAll("dialog[open]");
      if (viewerDialog && openDialogs[openDialogs.length - 1] !== viewerDialog) return;
      if (event.key === "ArrowRight") {
        event.preventDefault();
        navigate(1);
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        navigate(-1);
      }
    }
    window.addEventListener("keydown", handleWindowKeyDown);
    return () => window.removeEventListener("keydown", handleWindowKeyDown);
  }, [navigate]);

  if (!product) return null;

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if ((event.target as HTMLElement).closest("input, select, textarea")) return;
    if (event.key === "ArrowRight") {
      event.preventDefault();
      navigate(1);
    }
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      navigate(-1);
    }
  }

  const counterPad = Math.max(2, String(products.length).length);
  const thumbWindowRadius = 7;
  const maxVisibleThumbs = 20;
  const visibleThumbs =
    products.length <= maxVisibleThumbs
      ? products.map((item, i) => ({ item, i }))
      : Array.from({ length: thumbWindowRadius * 2 + 1 }, (_, offset) => {
          const i = (index - thumbWindowRadius + offset + products.length) % products.length;
          return { item: products[i], i };
        });

  return (
    <Modal titleId="product-detail-title" onClose={onClose} immersive>
      <ViewerUiContext.Provider value={{ fichaOpen, setFichaOpen }}>
      <LazyMotion features={loadAnimationFeatures} strict>
        <div ref={viewerRef} className={styles.viewer} onKeyDown={onKeyDown}>
          <header className={styles.header}>
            <BrandLogo className={styles.viewerLogo} decorativeFlag onClick={onClose} />
            <span>EL EQUIPO. EL CAMINO. TÚ.</span>
            <button type="button" className={styles.back} onClick={onClose}>
              <ArrowLeft size={14} /> Volver a la colección
            </button>
          </header>
          <div className={styles.navigation}>
            <p><strong>{String(index + 1).padStart(counterPad, "0")}</strong><span> / {String(products.length).padStart(counterPad, "0")}</span></p>
            <span>COLECCIÓN OUTDOOR <ArrowUpRight size={12} /></span>
          </div>
          <div
            className={styles.sceneWrap}
            onTouchStart={(event) => {
              touch.current = { x: event.touches[0].clientX, y: event.touches[0].clientY };
            }}
            onTouchEnd={(event) => {
              if (!touch.current) return;
              const dx = event.changedTouches[0].clientX - touch.current.x;
              const dy = event.changedTouches[0].clientY - touch.current.y;
              if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.6) navigate(dx < 0 ? 1 : -1);
              touch.current = null;
            }}
          >
            <ProductScene
              product={product}
              direction={direction}
              hasNavigated={hasNavigated}
              canNavigate={products.length > 1}
              activeVariant={activeVariant}
              isFlipped={isFlipped}
              flipCycle={flipCycle}
              zoomed={zoomed}
              imageIndex={imageIndex}
              size={size}
              color={color}
              onNavigate={navigate}
              onToggleFlip={() => {
                setIsFlipped((prev) => !prev);
                setFlipCycle((prev) => prev + 1);
                setZoomed(false);
              }}
              onToggleZoom={() => setZoomed((prev) => !prev)}
              onSelectImage={(i) => {
                setImageIndex(i);
                setZoomed(false);
                setIsFlipped(false);
              }}
              onSelectVariant={(variant) => {
                setSelectedVariantId(variant.id);
                setImageIndex(0);
                setZoomed(false);
                if (size && variant.unavailableSizes?.includes(size)) setSize("");
              }}
              onSelectSize={setSize}
              onSelectColor={setColor}
              onGoHome={onClose}
            />
          </div>
          <footer className={styles.footer}>
            <div className={styles.footerTitle}>
              <p>ENCUENTRA TU COMPAÑERO DE AVENTURA</p>
              <span>Explora la colección</span>
            </div>
            <nav className={styles.productNav} aria-label="Modelos de la colección">
              {visibleThumbs.map(({ item, i }) => (
                <button
                  type="button"
                  key={`${item.id}-${i}`}
                  aria-label={`Ver ${item.name}`}
                  aria-pressed={index === i}
                  onClick={() => selectByIndex(i)}
                >
                  <Image
                    src={item.thumbnail ?? item.imageFront ?? item.showcaseImage}
                    alt=""
                    width={65}
                    height={70}
                    loading={index === i ? "eager" : "lazy"}
                  />
                  <span>{getCategoryName(item.categoryId)}</span>
                </button>
              ))}
            </nav>
            <span className={styles.footerSignature}>MÁS ALLÁ<br /><strong>DEL CAMINO.</strong></span>
          </footer>
          <p className="sr-only" aria-live="polite" aria-atomic="true">
            Producto {index + 1} de {products.length}: {product.name}
          </p>
        </div>
      </LazyMotion>
      </ViewerUiContext.Provider>
    </Modal>
  );
}
