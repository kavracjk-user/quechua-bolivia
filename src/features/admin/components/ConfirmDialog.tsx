"use client";

import { useEffect, useId, useRef, type KeyboardEvent } from "react";
import type { ConfirmOptions } from "./context";
import styles from "./Admin.module.css";

/** Ventana de confirmación del panel (reemplaza al cuadro del navegador). */
export function ConfirmDialog({ options, onResolve }: { options: ConfirmOptions; onResolve: (value: boolean) => void }) {
  const titleId = useId();
  const textId = useId();
  const cancel = useRef<HTMLButtonElement>(null);
  const accept = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    (options.danger ? cancel : accept).current?.focus();
    return () => previous?.focus?.();
  }, [options.danger]);

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") { event.stopPropagation(); onResolve(false); return; }
    if (event.key !== "Tab") return;
    // el foco se queda dentro de la ventana
    const first = cancel.current;
    const last = accept.current;
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
  }

  return (
    <div className={styles.confirmBackdrop} onMouseDown={(event) => { if (event.target === event.currentTarget) onResolve(false); }}>
      <div className={styles.confirmBox} role="alertdialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={textId} onKeyDown={onKeyDown}>
        <h2 id={titleId} className={styles.confirmTitle}>{options.title}</h2>
        <p id={textId} className={styles.confirmText}>{options.message}</p>
        <div className={styles.confirmActions}>
          <button ref={cancel} type="button" className={styles.btn} onClick={() => onResolve(false)}>{options.cancelLabel ?? "Cancelar"}</button>
          <button ref={accept} type="button" className={`${styles.btn} ${options.danger ? styles.confirmDanger : styles.btnPrimary}`} onClick={() => onResolve(true)}>{options.confirmLabel ?? "Aceptar"}</button>
        </div>
      </div>
    </div>
  );
}
