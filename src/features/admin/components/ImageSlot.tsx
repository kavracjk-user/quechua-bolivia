"use client";

import { useRef, useState, type DragEvent } from "react";
import { makeSlotFiles, formatBytes } from "../lib/imageCompress";
import { SLOT_LABELS, type AdminApi, type Slot } from "../types";
import { errorMessage, type ConfirmOptions } from "./context";
import styles from "./Admin.module.css";

interface Props {
  api: AdminApi;
  colorId: number;
  slot: Slot;
  token: string | null;
  onChange: (token: string | null) => void;
  notify: (text: string, kind?: "ok" | "error") => void;
  confirm: (options: ConfirmOptions) => Promise<boolean>;
}

export function ImageSlot({ api, colorId, slot, token, onChange, notify, confirm }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<"idle" | "compressing" | "uploading">("idle");
  const [info, setInfo] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const label = SLOT_LABELS[slot];
  const busy = status !== "idle";
  const preview = token ? api.imageUrl(token, slot === "spec" ? "medium" : "thumb") : "";

  async function handle(file: File | undefined) {
    if (!file || busy) return;
    try {
      setStatus("compressing");
      const files = await makeSlotFiles(file, slot);
      setStatus("uploading");
      const newToken = await api.putImage(colorId, slot, files);
      setInfo(`${formatBytes(file.size)} → ${formatBytes(files.large.size)}`);
      onChange(newToken);
      notify(`${label} guardada`);
    } catch (e) {
      notify(errorMessage(e), "error");
    } finally {
      setStatus("idle");
      if (input.current) input.current.value = "";
    }
  }

  async function remove() {
    if (busy) return;
    const yes = await confirm({ title: "Quitar imagen", message: `Se quitará la imagen "${label}" de este color.`, confirmLabel: "Quitar imagen", danger: true });
    if (!yes) return;
    try {
      await api.deleteImage(colorId, slot);
      setInfo(null);
      onChange(null);
    } catch (e) {
      notify(errorMessage(e), "error");
    }
  }

  function drop(event: DragEvent) {
    event.preventDefault();
    setOver(false);
    void handle(event.dataTransfer.files[0]);
  }

  return (
    <div className={`${styles.slot} ${over ? styles.slotOver : ""} ${slot === "spec" ? styles.slotSpec : ""}`}
      onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={drop}>
      <div className={styles.slotTitle}>{label}</div>
      <div className={styles.slotPreview}>
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element -- vista previa de un archivo propio del panel
          <img src={preview} alt={label} />
        ) : (
          <span className={styles.hint}>Arrastra una imagen aquí</span>
        )}
      </div>
      {busy && <p className={styles.hint} role="status">{status === "compressing" ? "Comprimiendo…" : "Subiendo…"}</p>}
      {!busy && info && <p className={styles.hint}>{info}</p>}
      <input ref={input} type="file" accept="image/*" className={styles.hidden} aria-label={`Elegir imagen: ${label}`} onChange={(e) => void handle(e.target.files?.[0])} />
      <div className={styles.slotActions}>
        <button type="button" className={`${styles.btn} ${styles.btnSmall}`} disabled={busy} onClick={() => input.current?.click()}>{token ? "Cambiar" : "Elegir imagen"}</button>
        {token && <button type="button" className={`${styles.btn} ${styles.btnSmall} ${styles.btnGhost}`} disabled={busy} onClick={remove}>Quitar</button>}
      </div>
    </div>
  );
}
