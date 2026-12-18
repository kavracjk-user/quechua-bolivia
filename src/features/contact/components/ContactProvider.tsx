"use client";

import { createContext, useContext, useState, useSyncExternalStore, type ReactNode } from "react";
import { Check, Copy, MessageCircle, ArrowUpRight } from "lucide-react";
import { site } from "@/config/site";
import { buildProductUrl, buildWhatsAppMessage, buildWhatsAppUrl } from "@/lib/whatsapp";
import type { Product } from "@/features/catalog/types/product";
import { useStore } from "@/features/catalog/store/StoreProvider";
import { Modal } from "@/components/ui/Modal/Modal";
import styles from "./Contact.module.css";

const ContactContext = createContext<(message: string) => void>(() => {});

export function ContactProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  async function copyMessage() {
    try { await navigator.clipboard.writeText(message ?? ""); setCopied(true); setCopyError(false); }
    catch { setCopyError(true); }
  }
  return <ContactContext.Provider value={(text) => { setCopied(false); setCopyError(false); setMessage(text); }}>
    {children}
    {message && <Modal titleId="demo-contact-title" onClose={() => setMessage(null)} className={styles.demoModal}>
      <div className={styles.demoContent}>
        <span className={styles.demoIcon}><MessageCircle size={29} /></span>
        <p className="eyebrow">Outdoor Essential · Demo</p>
        <h2 id="demo-contact-title">Tu próxima aventura empieza aquí.</h2>
        <p>El WhatsApp de la tienda estará disponible pronto. Esta es una demostración: puedes copiar tu consulta, pero todavía no se enviará.</p>
        <label className={styles.messageLabel} htmlFor="contact-message">Tu consulta</label>
        <textarea id="contact-message" className={styles.message} readOnly value={message} rows={7} />
        <button className="button button-dark" onClick={copyMessage}>{copied ? <Check size={17} /> : <Copy size={17} />}{copied ? "Consulta copiada" : "Copiar consulta"}</button>
        <span role="status" className={styles.copyStatus}>{copied ? "El mensaje está en tu portapapeles." : copyError ? "Selecciona y copia el texto de tu consulta." : "No se enviará ningún mensaje automáticamente."}</span>
      </div>
    </Modal>}
  </ContactContext.Provider>;
}

const subscribeNoop = () => () => {};

export function WhatsAppButton({ product, selection, message: customMessage, children = "Consultar por WhatsApp", className = "button button-dark", compact = false }: { product?: Product; selection?: { size?: string; color?: string; sku?: string }; message?: (url: string | undefined) => string; children?: ReactNode; className?: string; compact?: boolean }) {
  const openDemo = useContext(ContactContext);
  const origin = useSyncExternalStore(
    subscribeNoop,
    () => site.url ?? window.location.origin,
    () => site.url ?? "",
  );
  const productUrl = product ? buildProductUrl(product.slug, origin) : undefined;
  const message = customMessage ? customMessage(productUrl) : buildWhatsAppMessage(product, { ...selection, url: productUrl });
  const phone = useStore().settings.whatsapp ?? site.whatsapp;
  const url = !site.demo ? buildWhatsAppUrl(phone, message) : null;
  const label = compact ? `${product ? "Comprar" : "Consultar"} por WhatsApp: ${product?.name ?? site.name}` : undefined;
  const content = <><MessageCircle size={compact ? 18 : 17} aria-hidden="true" />{!compact && children}{!compact && <ArrowUpRight size={15} aria-hidden="true" />}</>;
  return url ? <a className={className} href={url} target="_blank" rel="noopener noreferrer" aria-label={label}>{content}</a> : <button className={className} type="button" aria-label={label} aria-haspopup="dialog" onClick={() => openDemo(message)}>{content}</button>;
}
