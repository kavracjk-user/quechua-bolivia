"use client";

import Image from "next/image";
import { useState } from "react";
import { m, useReducedMotion } from "motion/react";
import { ArrowLeft, ArrowUpRight, FileText } from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo/BrandLogo";
import { Modal } from "@/components/ui/Modal/Modal";
import { getCategoryName } from "@/data/categories";
import { ProductExtras } from "./ProductExtras";
import { useStore } from "@/features/catalog/store/StoreProvider";
import { WhatsAppButton } from "@/features/contact/components/ContactProvider";
import { formatCurrency } from "@/lib/formatCurrency";
import type { ColorVariant, Product, ProductSpec } from "@/features/catalog/types/product";
import styles from "./ProductInfoCards.module.css";

const DIRECTIONAL_EASE = [0.22, 1, 0.36, 1] as const;

interface ProductInfoCardsProps {
  product: Product;
  hasNavigated: boolean;
  activeVariant: ColorVariant | null;
  selectedColor: string;
  selectedSize: string;
  frontImage: string;
  backImage: string | null;
  onSelectVariant: (variant: ColorVariant) => void;
  onSelectColor: (color: string) => void;
  onSelectSize: (size: string) => void;
  onGoHome?: () => void;
}

function getDisplaySpecs(product: Product, activeSku: string): ProductSpec[] {
  if (product.specs && product.specs.length > 0) return product.specs.slice(0, 4);
  return [
    { label: "CÓDIGO", value: activeSku },
    { label: "CATEGORÍA", value: getCategoryName(product.categoryId) },
    { label: "COLECCIÓN", value: product.featured ? "Outdoor Bolivia" : "Catálogo" },
    { label: "DISPONIBILIDAD", value: product.stockLabel ?? "Consultar" },
  ];
}

export function ProductInfoCards({
  product,
  hasNavigated,
  activeVariant,
  selectedColor,
  selectedSize,
  frontImage,
  backImage,
  onSelectVariant,
  onSelectColor,
  onSelectSize,
  onGoHome,
}: ProductInfoCardsProps) {
  /** Con datos del panel el producto es el protagonista: solo precio, color, talla y contacto. */
  const compact = useStore().products !== null;
  const [fullSpecOpen, setFullSpecOpen] = useState(false);
  const [specSide, setSpecSide] = useState<"front" | "back">("front");
  const reduceMotion = Boolean(useReducedMotion());

  const categoryLabel = getCategoryName(product.categoryId);
  const activeSku = activeVariant?.sku ?? product.id;
  const activeColorName = activeVariant?.name ?? selectedColor;
  const displaySpecs = getDisplaySpecs(product, activeSku);

  const animateMicro = hasNavigated && !reduceMotion;
  const microTransition = { duration: reduceMotion ? 0 : 0.46, ease: DIRECTIONAL_EASE };
  const microTransitionDelayed = { duration: reduceMotion ? 0 : 0.48, delay: reduceMotion ? 0 : 0.05, ease: DIRECTIONAL_EASE };

  const priceDisplay =
    product.price !== null
      ? `${product.currency ?? "Bs. "}${product.price}`
      : formatCurrency(product.price);

  const colorVariants = product.colorVariants ?? [];
  const hasVariants = colorVariants.length > 0;
  const hasLegacyColors = !hasVariants && product.colors.length > 0;
  const hasSizes = product.sizes.length > 0;

  function openFullSpec() {
    setSpecSide("front");
    setFullSpecOpen(true);
  }

  return (
    <>
      <div className={styles.cardsStack}>
        {/* Tarjeta Superior: Encabezado y Ficha Técnica */}
        <section className={styles.card} aria-label="Ficha técnica del producto">
          <div className={styles.categoryRow}>
            <span className={styles.categoryName}>{categoryLabel}</span>
            {!compact && <span className={styles.tagBadge}>{product.tag ?? "Colección Outdoor"}</span>}
          </div>

          <m.h2
            key={`title-${product.id}`}
            id="product-detail-title"
            className={styles.title}
            initial={animateMicro ? { opacity: 0, y: 10 } : false}
            animate={{ opacity: 1, y: 0 }}
            transition={microTransition}
          >
            {product.name}
            <span>.</span>
          </m.h2>

          {product.brand && <p className={styles.brand}>{product.brand}</p>}

          {(!compact || product.description) && <m.p
            key={`desc-${product.id}`}
            className={`${styles.description} ${compact ? styles.descriptionCompact : ""}`}
            initial={animateMicro ? { opacity: 0, y: 10 } : false}
            animate={{ opacity: 1, y: 0 }}
            transition={microTransitionDelayed}
          >
            {product.description}
          </m.p>}

          {!compact && <div className={styles.specsGrid}>
            {displaySpecs.map((spec) => (
              <div key={spec.label} className={styles.specCell}>
                <span className={styles.specLabel}>{spec.label}</span>
                <span className={styles.specValue}>{spec.value}</span>
              </div>
            ))}
          </div>}

          {!compact && <div className={styles.slugRow}>
            <button
              type="button"
              className={styles.slugLink}
              onClick={openFullSpec}
            >
              /productos/{product.slug}
              <ArrowUpRight size={14} aria-hidden="true" />
            </button>
          </div>}
        </section>

        {/* Tarjeta Inferior: Precio, Variantes y Acciones */}
        <section className={styles.card} aria-label="Información comercial y consulta">
          <div className={styles.priceRow}>
            <m.p
              key={`price-${product.id}-${product.price ?? "null"}`}
              className={styles.price}
              initial={animateMicro ? { opacity: 0, y: 10 } : false}
              animate={{ opacity: 1, y: 0 }}
              transition={microTransitionDelayed}
            >
              {compact && product.priceOriginal != null && product.price !== null && product.priceOriginal > product.price && <s className={styles.oldPrice}>{formatCurrency(product.priceOriginal)}</s>}
              {priceDisplay}
            </m.p>
            {!compact && <span className={styles.stockBadge}>
              {product.stockLabel ?? "Disponible bajo consulta"}
            </span>}
          </div>

          {!compact && <p className={styles.skuLine}>
            <span className={styles.skuLabel}>SKU:</span>{" "}
            <strong className={styles.skuValue}>{activeSku}</strong>
          </p>}

          {hasVariants ? (
            <div className={styles.selectorBlock}>
              <div className={styles.selectorHeader}>
                <span className={styles.selectorLabel}>COLOR</span>
                <span className={styles.selectorValue}>{activeColorName}</span>
              </div>
              <div className={styles.swatchRow} role="group" aria-label="Elige tu color">
                {colorVariants.map((variant) => {
                  const isActive = activeVariant?.id === variant.id;
                  return (
                    <button
                      type="button"
                      key={variant.id}
                      className={`${styles.swatchButton} ${isActive ? styles.swatchActive : ""}`}
                      aria-label={variant.name}
                      aria-pressed={isActive}
                      onClick={() => onSelectVariant(variant)}
                      style={{
                        backgroundColor: variant.hex,
                        boxShadow: isActive ? `0 0 0 2px #f4f3ee, 0 0 0 4px ${variant.hex}` : undefined,
                      }}
                    />
                  );
                })}
              </div>
            </div>
          ) : hasLegacyColors ? (
            <fieldset className={styles.legacyFieldset}>
              <legend>Elige tu color</legend>
              <div className={styles.legacyOptions}>
                {product.colors.map((item) => (
                  <button
                    type="button"
                    key={item}
                    aria-pressed={selectedColor === item}
                    onClick={() => onSelectColor(selectedColor === item ? "" : item)}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </fieldset>
          ) : null}

          {hasSizes ? (
            <fieldset className={styles.sizeFieldset}>
              <div className={styles.selectorHeader}>
                <legend className={styles.selectorLabel}>TALLA</legend>
                <span className={styles.selectorValue}>{selectedSize || "Selecciona"}</span>
              </div>
              <div className={styles.sizeRow}>
                {product.sizes.map((item) => {
                  const unavailable = activeVariant?.unavailableSizes?.includes(item) ?? false;
                  const active = selectedSize === item;
                  return (
                    <button
                      type="button"
                      key={item}
                      disabled={unavailable}
                      aria-pressed={active}
                      className={`${styles.sizeButton} ${active ? styles.sizeActive : ""} ${unavailable ? styles.sizeUnavailable : ""}`}
                      onClick={() => onSelectSize(active ? "" : item)}
                    >
                      {item}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          ) : null}

          {!hasVariants && !hasLegacyColors && !hasSizes && (
            <div className={styles.selectorBlock}>
              <div className={styles.selectorHeader}>
                <span className={styles.selectorLabel}>COLOR Y TALLA</span>
                <span className={styles.selectorMuted}>Por confirmar al consultar</span>
              </div>
            </div>
          )}

          <div className={styles.actionsStack}>
            <WhatsAppButton
              product={product}
              selection={{ size: selectedSize, color: activeColorName, sku: activeSku }}
              className={styles.whatsappButton}
            >Comprar por WhatsApp</WhatsAppButton>
            {!compact && <button
              type="button"
              className={styles.specButton}
              aria-haspopup="dialog"
              onClick={openFullSpec}
            >
              <FileText size={15} aria-hidden="true" />
              VER FICHA COMPLETA
            </button>}
            <ProductExtras product={product} variant={activeVariant} />
          </div>
        </section>
      </div>

      {fullSpecOpen && (
        <Modal
          titleId="product-full-spec-title"
          onClose={() => setFullSpecOpen(false)}
          immersive
        >
          <div className={styles.fullSpecShell}>
            <div className={styles.fullSpecContainer}>
              <div className={styles.breadcrumbBar}>
                <BrandLogo
                  className={styles.fullSpecLogo}
                  decorativeFlag
                  onClick={() => {
                    setFullSpecOpen(false);
                    onGoHome?.();
                  }}
                />
                <p className={styles.breadcrumbs}>
                  <span>Colección</span> / <strong>{categoryLabel}</strong> / {product.name}
                </p>
                <button
                  type="button"
                  className={styles.breadcrumbBack}
                  onClick={() => setFullSpecOpen(false)}
                >
                  <ArrowLeft size={14} aria-hidden="true" />
                  Volver al visor
                </button>
              </div>

              <div className={styles.fullSpecGrid}>
                {/* Columna Izquierda: Visor grande + Miniaturas Frontal / Trasera */}
                <div className={styles.fullSpecMediaCol}>
                  <div className={styles.fullSpecStage}>
                    <div className={styles.fullSpecStageAura} aria-hidden="true" />
                    <Image
                      src={specSide === "back" && backImage ? backImage : frontImage}
                      alt={
                        specSide === "back" && backImage
                          ? `${product.name} — vista trasera`
                          : product.name
                      }
                      fill
                      sizes="(max-width: 900px) 88vw, 44vw"
                      className={styles.fullSpecImage}
                    />
                  </div>

                  <div className={styles.fullSpecThumbs} role="group" aria-label="Vistas del producto">
                    <button
                      type="button"
                      className={`${styles.fullSpecThumb} ${specSide === "front" ? styles.fullSpecThumbActive : ""}`}
                      aria-label="Ver vista frontal"
                      aria-pressed={specSide === "front"}
                      onClick={() => setSpecSide("front")}
                    >
                      <Image src={frontImage} alt="" width={60} height={68} />
                      <span>Frontal</span>
                    </button>
                    {backImage && (
                      <button
                        type="button"
                        className={`${styles.fullSpecThumb} ${specSide === "back" ? styles.fullSpecThumbActive : ""}`}
                        aria-label="Ver vista trasera"
                        aria-pressed={specSide === "back"}
                        onClick={() => setSpecSide("back")}
                      >
                        <Image src={backImage} alt="" width={60} height={68} />
                        <span>Trasera</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Columna Derecha: Ficha Completa Glassmorphism */}
                <div className={styles.fullSpecDetailCard}>
                  <div className={styles.fullSpecMetaTop}>
                    <span className={styles.fullSpecCategory}>
                      {categoryLabel} · {product.tag ?? "COLECCIÓN OUTDOOR"}
                    </span>
                    <span className={styles.stockBadge}>
                      {product.stockLabel ?? "Disponible bajo consulta"}
                    </span>
                  </div>

                  <h2 id="product-full-spec-title" className={styles.fullSpecTitle}>
                    Ficha técnica · {product.name}
                    <span>.</span>
                  </h2>

                  <div className={styles.fullSpecPriceMeta}>
                    <p className={styles.fullSpecPrice}>{priceDisplay}</p>
                    <p className={styles.fullSpecSkuUrl}>
                      <span>SKU:</span> <strong>{activeSku}</strong> · <span>URL:</span>{" "}
                      <code>/productos/{product.slug}</code>
                    </p>
                  </div>

                  <p className={styles.fullSpecDesc}>{product.description}</p>

                  {hasVariants && (
                    <div className={styles.selectorBlock}>
                      <div className={styles.selectorHeader}>
                        <span className={styles.selectorLabel}>COLOR SELECCIONADO</span>
                        <span className={styles.selectorValue}>{activeColorName}</span>
                      </div>
                      <div className={styles.swatchRow} role="group" aria-label="Variantes de color">
                        {colorVariants.map((variant) => {
                          const isActive = activeVariant?.id === variant.id;
                          return (
                            <button
                              type="button"
                              key={variant.id}
                              className={`${styles.swatchButton} ${isActive ? styles.swatchActive : ""}`}
                              aria-label={variant.name}
                              aria-pressed={isActive}
                              onClick={() => onSelectVariant(variant)}
                              style={{
                                backgroundColor: variant.hex,
                                boxShadow: isActive ? `0 0 0 2px #f4f3ee, 0 0 0 4px ${variant.hex}` : undefined,
                              }}
                            />
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {hasSizes && (
                    <fieldset className={styles.sizeFieldset}>
                      <div className={styles.selectorHeader}>
                        <legend className={styles.selectorLabel}>TALLA</legend>
                        <span className={styles.selectorValue}>{selectedSize || "Selecciona"}</span>
                      </div>
                      <div className={styles.sizeRow}>
                        {product.sizes.map((item) => {
                          const unavailable = activeVariant?.unavailableSizes?.includes(item) ?? false;
                          const active = selectedSize === item;
                          return (
                            <button
                              type="button"
                              key={item}
                              disabled={unavailable}
                              aria-pressed={active}
                              className={`${styles.sizeButton} ${active ? styles.sizeActive : ""} ${unavailable ? styles.sizeUnavailable : ""}`}
                              onClick={() => onSelectSize(active ? "" : item)}
                            >
                              {item}
                            </button>
                          );
                        })}
                      </div>
                    </fieldset>
                  )}

                  <div className={styles.fullSpecCtaRow}>
                    <WhatsAppButton
                      product={product}
                      selection={{ size: selectedSize, color: activeColorName, sku: activeSku }}
                      className={styles.whatsappButton}
                    >Comprar por WhatsApp</WhatsAppButton>
                  </div>

                  {/* Grilla inferior de 3 bloques armonizada */}
                  <div className={styles.fullSpecTripleGrid}>
                    <div className={styles.fullSpecSubCard}>
                      <h3>DETALLES</h3>
                      <ul>
                        <li>Código: {activeSku}</li>
                        <li>Categoría: {categoryLabel}</li>
                        <li>Ruta: /productos/{product.slug}</li>
                      </ul>
                    </div>
                    <div className={styles.fullSpecSubCard}>
                      <h3>FICHA TÉCNICA</h3>
                      <ul>
                        {displaySpecs.map((spec) => (
                          <li key={spec.label}>
                            {spec.label}: {spec.value}
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div className={styles.fullSpecSubCard}>
                      <h3>GUÍA DE CONSULTA</h3>
                      <p>
                        {hasSizes
                          ? `Tallas confirmadas: ${product.sizes.join(", ")}.`
                          : "Consulta tallas, colores y disponibilidad con nuestro equipo por WhatsApp."}
                      </p>
                      {product.careNotes && product.careNotes.length > 0 && (
                        <ul>
                          {product.careNotes.map((note) => (
                            <li key={note}>{note}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
