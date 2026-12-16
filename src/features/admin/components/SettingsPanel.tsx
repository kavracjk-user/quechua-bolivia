"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { convertQrToWebp } from "../lib/imageCompress";
import type { Settings } from "../types";
import { errorMessage, type AdminContext } from "./context";
import styles from "./Admin.module.css";

export function SettingsPanel({ ctx }: { ctx: AdminContext }) {
  const { api, notify } = ctx;
  const [settings, setSettings] = useState<Settings | null>(null);
  const [expiring, setExpiring] = useState(false);
  const [whatsapp, setWhatsapp] = useState("");
  const [email, setEmail] = useState("");
  const [holder, setHolder] = useState("");
  const [validUntil, setValidUntil] = useState("");
  const [saving, setSaving] = useState(false);
  const qrInput = useRef<HTMLInputElement>(null);

  function apply(s: Settings) {
    setSettings(s);
    setWhatsapp(s.whatsapp ?? "");
    setEmail(s.email ?? "");
    setHolder(s.yape.holder ?? "");
    setValidUntil(s.yape.validUntil ?? "");
    setExpiring(!!s.yape.validUntil && new Date(s.yape.validUntil).getTime() - Date.now() < 60 * 86_400_000);
  }

  useEffect(() => {
    let cancelled = false;
    api.getSettings().then((s) => { if (!cancelled) apply(s); }).catch((e) => { if (!cancelled) notify(errorMessage(e), "error"); });
    return () => { cancelled = true; };
  }, [api, notify]);

  async function save(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      apply(await api.updateSettings({ whatsapp, email, yapeHolder: holder, yapeValidUntil: validUntil }));
      notify("Ajustes guardados");
    } catch (e) { notify(errorMessage(e), "error"); } finally { setSaving(false); }
  }

  async function uploadQr(file: File | undefined) {
    if (!file) return;
    try {
      const normalized = await convertQrToWebp(file);
      await api.putYapeQr(normalized);
      apply(await api.getSettings());
      notify("QR de Yape actualizado y convertido automáticamente a formato web");
    } catch (e) { notify(errorMessage(e), "error"); } finally { if (qrInput.current) qrInput.current.value = ""; }
  }

  if (!settings) return <p className={styles.hint} role="status">Cargando…</p>;
  const qr = api.qrUrl(settings.yape.qr);

  return (
    <section aria-labelledby="settings-title">
      <div className={styles.pageHead}><h1 id="settings-title">Ajustes</h1></div>
      <form className={styles.card} onSubmit={save}>
        <h2>Contacto y pago</h2>
        <div className={styles.grid2}>
          <label className={styles.field}><span className={styles.label}>WhatsApp del negocio</span><input className={styles.input} inputMode="tel" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} placeholder="+591 7XXXXXXX" /></label>
          <label className={styles.field}><span className={styles.label}>Correo de contacto</span><input className={styles.input} type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
          <label className={styles.field}><span className={styles.label}>Titular de la cuenta Yape</span><input className={styles.input} value={holder} onChange={(e) => setHolder(e.target.value)} maxLength={80} /></label>
          <label className={styles.field}><span className={styles.label}>El QR de Yape vence el</span><input className={styles.input} type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} /></label>
        </div>
        {expiring && <p role="alert" className={styles.errorText}>El QR de Yape vence pronto o ya venció. Súbelo de nuevo antes de esa fecha.</p>}
        <div className={styles.formActions}><button type="submit" className={`${styles.btn} ${styles.btnPrimary}`} disabled={saving}>{saving ? "Guardando…" : "Guardar ajustes"}</button></div>
      </form>

      <div className={styles.card}>
        <h2>QR de Yape</h2>
        <p className={styles.hint}>Es la imagen que verán los clientes al pagar. Puedes subir JPG, PNG, WebP, AVIF u otros formatos: el sistema la convierte automáticamente.</p>
        <div className={styles.qrBox}>
          {qr ? (
            // eslint-disable-next-line @next/next/no-img-element -- vista previa del QR subido
            <img src={qr} alt="QR de Yape actual" />
          ) : <span className={styles.hint}>Todavía no hay un QR cargado.</span>}
        </div>
        <input ref={qrInput} type="file" accept="image/*" className={styles.hidden} aria-label="Elegir imagen del QR" onChange={(e) => void uploadQr(e.target.files?.[0])} />
        <button type="button" className={styles.btn} onClick={() => qrInput.current?.click()}>{qr ? "Cambiar QR" : "Subir QR"}</button>
      </div>
    </section>
  );
}
