"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type WheelEvent } from "react";
import { ChevronLeft, ChevronRight, FileText, Minus, MoveHorizontal, Plus } from "lucide-react";
import type { ColorVariant, Product } from "@/features/catalog/types/product";
import { useViewerUi } from "./viewerUi";
import styles from "./ProductViewer.module.css";

const MAX_SCALE = 4;
const DOUBLE_TAP_ZOOM = 2.5;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

interface Transform { s: number; x: number; y: number }
const IDENTITY: Transform = { s: 1, x: 0, y: 0 };

/**
 * Escenario del producto: fondo gris claro, fotos en orden de giro (frente, laterales, espalda),
 * deslizar para girar, pellizcar o doble toque para ampliar y arrastrar para mover.
 * Solo se descarga la foto grande cuando la persona hace zoom.
 */
export function StoreStage({ product, variant, canNavigate, onNavigate }: { product: Product; variant: ColorVariant; canNavigate: boolean; onNavigate: (direction: 1 | -1) => void }) {
  const { setFichaOpen } = useViewerUi();
  const views = useMemo(() => variant.views ?? [], [variant.views]);
  const [index, setIndex] = useState(0);
  const [t, setT] = useState<Transform>(IDENTITY);
  const [wantLarge, setWantLarge] = useState(false);
  const [largeReady, setLargeReady] = useState<string | null>(null);
  const [hint, setHint] = useState(() => typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches);
  const stage = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef({ startX: 0, startY: 0, startTime: 0, moved: 0, pinchDistance: 0, pinchScale: 1, lastTapTime: 0, lastTapX: 0, lastTapY: 0 });
  const tRef = useRef<Transform>(IDENTITY);

  const current = views[Math.min(index, Math.max(0, views.length - 1))];
  const multiple = views.length > 1;

  const apply = useCallback((next: Transform) => {
    const box = stage.current?.getBoundingClientRect();
    const s = clamp(next.s, 1, MAX_SCALE);
    const limitX = box ? ((s - 1) * box.width) / 2 : 0;
    const limitY = box ? ((s - 1) * box.height) / 2 : 0;
    const out = s <= 1 ? IDENTITY : { s, x: clamp(next.x, -limitX, limitX), y: clamp(next.y, -limitY, limitY) };
    if (out.s > 1) setWantLarge(true);
    tRef.current = out;
    setT(out);
  }, []);

  /** Cambia el zoom manteniendo fijo el punto (px, py), medido desde el centro del escenario. */
  const zoomAt = useCallback((newScale: number, px: number, py: number) => {
    const cur = tRef.current;
    const s = clamp(newScale, 1, MAX_SCALE);
    apply({ s, x: px - ((px - cur.x) * s) / cur.s, y: py - ((py - cur.y) * s) / cur.s });
  }, [apply]);

  const relative = (clientX: number, clientY: number) => {
    const box = stage.current?.getBoundingClientRect();
    return box ? { x: clientX - box.left - box.width / 2, y: clientY - box.top - box.height / 2 } : { x: 0, y: 0 };
  };

  const go = useCallback((direction: 1 | -1) => {
    if (!multiple) return;
    setIndex((value) => (value + direction + views.length) % views.length);
    tRef.current = IDENTITY;
    setT(IDENTITY);
  }, [multiple, views.length]);

  // al cambiar de foto se vuelve al tamaño normal y se precargan las vecinas (livianas)
  useEffect(() => {
    if (!multiple) return;
    for (const offset of [1, -1]) {
      const neighbor = views[(index + offset + views.length) % views.length];
      if (neighbor) new window.Image().src = neighbor.src;
    }
  }, [index, views, multiple]);

  useEffect(() => {
    if (!hint) return;
    const timer = window.setTimeout(() => setHint(false), 4500);
    return () => window.clearTimeout(timer);
  }, [hint]);

  function onPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const g = gesture.current;
    if (pointers.current.size === 1) { g.startX = event.clientX; g.startY = event.clientY; g.startTime = Date.now(); g.moved = 0; }
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      g.pinchDistance = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      g.pinchScale = tRef.current.s;
      g.moved = 99;
    }
    setHint(false);
  }

  function onPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const previous = pointers.current.get(event.pointerId);
    if (!previous) return;
    const g = gesture.current;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      const distance = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      const mid = relative((a.x + b.x) / 2, (a.y + b.y) / 2);
      zoomAt(g.pinchScale * (distance / g.pinchDistance), mid.x, mid.y);
      return;
    }
    const dx = event.clientX - previous.x;
    const dy = event.clientY - previous.y;
    g.moved = Math.max(g.moved, Math.hypot(event.clientX - g.startX, event.clientY - g.startY));
    if (tRef.current.s > 1) apply({ s: tRef.current.s, x: tRef.current.x + dx, y: tRef.current.y + dy });
  }

  function onPointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    if (!pointers.current.has(event.pointerId)) return;
    const g = gesture.current;
    pointers.current.delete(event.pointerId);
    if (pointers.current.size > 0) return;
    const elapsed = Date.now() - g.startTime;
    const dx = event.clientX - g.startX;
    const dy = event.clientY - g.startY;

    if (g.moved < 10 && elapsed < 300) {
      // toque: dos toques seguidos amplían o restablecen
      const now = Date.now();
      if (now - g.lastTapTime < 320 && Math.hypot(event.clientX - g.lastTapX, event.clientY - g.lastTapY) < 40) {
        const point = relative(event.clientX, event.clientY);
        if (tRef.current.s > 1) apply(IDENTITY); else zoomAt(DOUBLE_TAP_ZOOM, point.x, point.y);
        g.lastTapTime = 0;
      } else { g.lastTapTime = now; g.lastTapX = event.clientX; g.lastTapY = event.clientY; }
      return;
    }
    // deslizar de lado: gira entre las fotos; con una sola foto pasa al producto vecino
    if (tRef.current.s <= 1.02 && g.moved < 99 && Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      const direction = dx < 0 ? 1 : -1;
      if (multiple) go(direction); else if (canNavigate) onNavigate(direction);
    }
  }

  function onWheel(event: WheelEvent<HTMLDivElement>) {
    const point = relative(event.clientX, event.clientY);
    zoomAt(tRef.current.s * (event.deltaY < 0 ? 1.18 : 1 / 1.18), point.x, point.y);
  }

  if (!current) return null;
  const zoomed = t.s > 1.01;
  const label = `${current.label}${multiple ? ` · ${index + 1}/${views.length}` : ""}`;

  return (
    <div className={styles.storeWrap}>
      <div className={styles.thumbColumn} role="group" aria-label="Imágenes del producto">
        {views.map((view, i) => (
          <button type="button" key={view.key} aria-label={`Ver ${view.label.toLowerCase()}`} aria-pressed={i === index} onClick={() => { setIndex(i); tRef.current = IDENTITY; setT(IDENTITY); }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={view.thumb} alt="" width={56} height={64} loading="lazy" decoding="async" />
          </button>
        ))}
        {variant.specImage && (
          <button type="button" aria-label="Ver ficha técnica" aria-haspopup="dialog" onClick={() => setFichaOpen(true)}>
            <FileText size={22} aria-hidden="true" /><span>Ficha</span>
          </button>
        )}
      </div>

      <div
        ref={stage}
        className={`${styles.storeStage} ${zoomed ? styles.storeStageZoomed : ""}`}
        role="group"
        aria-roledescription="visor de imágenes"
        aria-label={`${product.name}. ${label}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onWheel={onWheel}
        onTouchStart={(event) => event.stopPropagation()}
        onTouchEnd={(event) => event.stopPropagation()}
      >
        <div className={styles.storeImageLayer} style={{ transform: `translate(${t.x}px, ${t.y}px) scale(${t.s})` }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img key={current.src} className={`${styles.storeImage} ${largeReady === current.large ? styles.storeImageHidden : ""}`} src={current.src} alt={`${product.name} — ${current.label.toLowerCase()}`} draggable={false} decoding="async" />
          {wantLarge && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={current.large}
              className={`${styles.storeImage} ${styles.storeImageLarge} ${largeReady === current.large ? styles.storeImageReady : ""}`}
              src={current.large}
              alt=""
              aria-hidden="true"
              draggable={false}
              onLoad={() => setLargeReady(current.large)}
            />
          )}
        </div>

        {hint && <p className={styles.storeHint} role="status">{multiple ? "Desliza para girar · " : ""}Toca dos veces para ampliar</p>}

        {multiple && (
          <div className={styles.viewPill} role="group" aria-label="Girar el producto">
            <button type="button" aria-label="Foto anterior" onClick={() => go(-1)}><ChevronLeft size={18} /></button>
            <span className={styles.viewPillLabel}><MoveHorizontal size={14} aria-hidden="true" />{label}</span>
            <button type="button" aria-label="Foto siguiente" onClick={() => go(1)}><ChevronRight size={18} /></button>
          </div>
        )}

        <div className={styles.zoomControls} role="group" aria-label="Zoom">
          <button type="button" aria-label="Alejar" disabled={!zoomed} onClick={() => zoomAt(tRef.current.s / 1.6, 0, 0)}><Minus size={18} /></button>
          <button type="button" aria-label="Acercar" disabled={t.s >= MAX_SCALE} onClick={() => zoomAt(Math.max(tRef.current.s, 1) * 1.6, 0, 0)}><Plus size={18} /></button>
        </div>
        <span className="sr-only" role="status">{zoomed ? "Imagen ampliada" : label}</span>
      </div>
    </div>
  );
}
