"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { AnimatePresence, LazyMotion, m, useReducedMotion } from "motion/react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUpRight, MapPin, Mountain } from "lucide-react";
import { destinations } from "@/data/destinations";
import styles from "./Showcase.module.css";

const loadAnimationFeatures = () => import("./motion-features").then((module) => module.default);

export function Showcase() {
  const [index, setIndex] = useState(0);
  const reduceMotion = useReducedMotion();
  const touch = useRef<{ x: number; y: number } | null>(null);
  const destination = destinations[index];
  const nextDestination = destinations[(index + 1) % destinations.length];
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const image = new window.Image();
      image.src = window.matchMedia("(max-width: 700px)").matches ? nextDestination.mobileImage : nextDestination.image;
    }, 1800);
    return () => window.clearTimeout(timer);
  }, [nextDestination]);
  function navigate(step: number) { setIndex((current) => (current + step + destinations.length) % destinations.length); }
  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === "ArrowRight") { event.preventDefault(); navigate(1); }
    if (event.key === "ArrowLeft") { event.preventDefault(); navigate(-1); }
    if (event.key === "Home") { event.preventDefault(); setIndex(0); }
    if (event.key === "End") { event.preventDefault(); setIndex(destinations.length - 1); }
  }
  return <LazyMotion features={loadAnimationFeatures} strict>
    <section id="inicio" className={styles.hero} aria-roledescription="carrusel" aria-label="Paisajes de Bolivia" tabIndex={0} onKeyDown={onKeyDown}
      onTouchStart={(event) => { touch.current = { x: event.touches[0].clientX, y: event.touches[0].clientY }; }}
      onTouchEnd={(event) => {
        if (!touch.current) return;
        const dx = event.changedTouches[0].clientX - touch.current.x;
        const dy = event.changedTouches[0].clientY - touch.current.y;
        if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) navigate(dx < 0 ? 1 : -1);
        touch.current = null;
      }}>
      <AnimatePresence initial={false}>
        <m.div className={styles.landscape} key={destination.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduceMotion ? 0 : .7 }}>
          <picture><source media="(max-width: 700px)" srcSet={destination.mobileImage} /><Image src={destination.image} alt={destination.alt} fill sizes="100vw" loading="eager" fetchPriority={index === 0 ? "high" : "auto"} className={styles.landscapeImage} /></picture>
        </m.div>
      </AnimatePresence>
      <div className={styles.shade} />
      <div className={`container ${styles.stage}`}>
        <div className={styles.edition}><span>EL EXTERIOR ES TU LUGAR.</span><span>OUTDOOR ESSENTIAL / BOLIVIA</span></div>
        <div className={styles.copy} role="group" aria-roledescription="diapositiva" aria-label={`${index + 1} de ${destinations.length}: ${destination.name}`}>
          <p className={styles.category}><span /> INDUMENTARIA & EQUIPAMIENTO OUTDOOR</p>
          <h1>{destination.headline.split("\n").map((line) => <span key={line}>{line.endsWith(".") ? <>{line.slice(0, -1)}<em>.</em></> : line}</span>)}</h1>
          <p className={styles.description}>{destination.description}</p>
          <div className={styles.actions}><a className="button button-primary" href="#coleccion">Explorar colección <ArrowUpRight size={17} /></a><a className="button button-outline" href="#actividades">Encuentra tu aventura <ArrowRight size={16} /></a></div>
          <p className={styles.smallPrint}><Mountain size={16} /> Nuestro espíritu está aquí. En Bolivia.</p>
        </div>
        <div className={styles.location}><MapPin size={19} strokeWidth={1.3} /><div><span>{destination.region}</span><p>{destination.name}</p><small>{destination.activity}</small></div></div>
        <div className={styles.bottom}>
          <a href="#categorias" className={styles.scrollHint}><ArrowDown size={14} /> DESCUBRE MÁS</a>
          <div className={styles.pagination} aria-label="Seleccionar paisaje de Bolivia"><span className={styles.current}>{String(index + 1).padStart(2, "0")}</span>{destinations.map((item, i) => <button key={item.id} type="button" aria-label={`Mostrar ${item.name}`} aria-current={index === i ? "true" : undefined} onClick={() => setIndex(i)}><span className={index === i ? styles.selected : ""} /></button>)}<span className={styles.total}>{String(destinations.length).padStart(2, "0")}</span></div>
          <div className={styles.arrows}><button type="button" aria-label="Paisaje anterior" onClick={() => navigate(-1)}><ArrowLeft size={19} /></button><button type="button" aria-label="Paisaje siguiente" onClick={() => navigate(1)}><ArrowRight size={19} /></button></div>
        </div>
        <div className={styles.credit}>Foto: <a href={destination.source} target="_blank" rel="noopener noreferrer">{destination.author}</a><span>·</span><a href={destination.licenseUrl} target="_blank" rel="noopener noreferrer">{destination.license}</a></div>
      </div>
      <p className="sr-only" aria-live="polite" aria-atomic="true">Paisaje {index + 1} de {destinations.length}: {destination.name}</p>
    </section>
  </LazyMotion>;
}
