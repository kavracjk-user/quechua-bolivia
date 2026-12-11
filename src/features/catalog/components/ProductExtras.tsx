"use client";

import Image from "next/image";
import { useState } from "react";
import { Check, FileText, QrCode, Share2 } from "lucide-react";
import { Modal } from "@/components/ui/Modal/Modal";
import { WhatsAppButton } from "@/features/contact/components/ContactProvider";
import { useStore } from "@/features/catalog/store/StoreProvider";
import { useViewerUi } from "./viewerUi";
import { site } from "@/config/site";
import type { ColorVariant, Product } from "@/features/catalog/types/product";
import { formatCurrency } from "@/lib/formatCurrency";
import { buildPaymentMessage, buildProductUrl } from "@/lib/whatsapp";
import { isQrExpired } from "@/features/catalog/services/yape";
import styles from "./ProductInfoCards.module.css";
import extras from "./ProductExtras.module.css";

function formatDate(value: string) {
  const [year, month, day] = value.split("-");
  return `${day}/${month}/${year}`;
}

export function ProductExtras({ product, variant }: { product: Product; variant: ColorVariant | null }) {
  const { settings } = useStore();
  const { fichaOpen, setFichaOpen } = useViewerUi();
  const [payOpen, setPayOpen] = useState(false);
  const [shared, setShared] = useState<"idle" | "copied" | "error">("idle");
  const hasFicha = Boolean(variant?.specImage);
  const hasQr = Boolean(settings.yape.qrUrl);

  /** Enlace directo al producto. Solo lleva el código público: no expone nada del panel. */
  async function share() {
    const link = buildProductUrl(product.id, site.url ?? window.location.origin);
    try {
      if (typeof navigator.share === "function" && window.matchMedia("(pointer: coarse)").matches) {
        await navigator.share({ title: product.name, url: link });
        return;
      }
      await navigator.clipboard.writeText(link);
      setShared("copied");
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setShared("error");
    }
    window.setTimeout(() => setShared("idle"), 3000);
  }
  const expired = isQrExpired(settings.yape.validUntil);
  const hasDiscount = product.priceOriginal != null && product.price !== null && product.priceOriginal > product.price;
  const payMessage = (url: string | undefined) => buildPaymentMessage(product, { color: variant?.name, url });

  return <>
    <button type="button" className={styles.specButton} onClick={() => void share()}>{shared === "copied" ? <Check size={15} aria-hidden="true" /> : <Share2 size={15} aria-hidden="true" />}{shared === "copied" ? "ENLACE COPIADO" : shared === "error" ? "NO SE PUDO COPIAR" : "COMPARTIR ENLACE"}</button>
    <span className="sr-only" role="status">{shared === "copied" ? "Enlace del producto copiado" : ""}</span>
    {hasFicha && <button type="button" className={styles.specButton} aria-haspopup="dialog" onClick={() => setFichaOpen(true)}><FileText size={15} aria-hidden="true" />VER FICHA TÉCNICA</button>}
    {hasQr && <button type="button" className={styles.specButton} aria-haspopup="dialog" onClick={() => setPayOpen(true)}><QrCode size={15} aria-hidden="true" />PAGAR CON YAPE</button>}

    {fichaOpen && variant?.specImage && <Modal titleId="product-ficha-title" onClose={() => setFichaOpen(false)} className={extras.modal}>
      <div className={extras.content}>
        <p className="eyebrow">Ficha técnica</p>
        <h2 id="product-ficha-title">{product.name}{variant.name ? ` · ${variant.name}` : ""}</h2>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className={extras.ficha} src={variant.specImageLarge ?? variant.specImage} alt={`Ficha técnica de ${product.name}, color ${variant.name}`} />
      </div>
    </Modal>}

    {payOpen && <Modal titleId="product-pay-title" onClose={() => setPayOpen(false)} className={extras.modal}>
      <div className={extras.content}>
        <p className="eyebrow">Pago con Yape</p>
        <h2 id="product-pay-title">{product.name}</h2>
        <p className={extras.price}>{hasDiscount && <s>{formatCurrency(product.priceOriginal ?? null)}</s>} <strong>{formatCurrency(product.price)}</strong></p>
        {expired ? <p className={extras.notice} role="status">El QR de pago se está actualizando. Escríbenos por WhatsApp y te indicamos cómo pagar.</p> : <>
          <Image className={extras.qr} src={settings.yape.qrUrl!} alt="Código QR de Yape para pagar" width={280} height={280} unoptimized />
          {settings.yape.holder && <p className={extras.holder}>A nombre de <strong>{settings.yape.holder}</strong></p>}
          <ol className={extras.steps}>
            <li>Abre Yape y escanea el código.</li>
            <li>Paga {product.price !== null ? <strong>{formatCurrency(product.price)}</strong> : "el monto acordado"}.</li>
            <li>Envíanos el comprobante por WhatsApp para coordinar la entrega.</li>
          </ol>
          {settings.yape.validUntil && <p className={extras.valid}>QR válido hasta el {formatDate(settings.yape.validUntil)}</p>}
        </>}
        <WhatsAppButton product={product} message={payMessage} className={styles.whatsappButton}>{expired ? "Consultar cómo pagar" : "Enviar comprobante por WhatsApp"}</WhatsAppButton>
      </div>
    </Modal>}
  </>;
}
