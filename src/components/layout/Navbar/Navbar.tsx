"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { Menu, X, ArrowUpRight } from "lucide-react";
import { navigation } from "@/config/site";
import styles from "./Navbar.module.css";

export function Navbar() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [active, setActive] = useState("#inicio");
  const toggle = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLElement>(null);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 30);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) if (entry.isIntersecting) setActive(`#${entry.target.id}`);
    }, { rootMargin: "-10% 0px -65% 0px" });
    navigation.forEach(({ href }) => { const section = document.querySelector(href); if (section) observer.observe(section); });
    return () => { window.removeEventListener("scroll", onScroll); observer.disconnect(); };
  }, []);
  useEffect(() => {
    if (!open) return;
    const dismiss = (event: KeyboardEvent) => { if (event.key === "Escape") { setOpen(false); toggle.current?.focus(); } };
    const outside = (event: PointerEvent) => { if (!menu.current?.contains(event.target as Node) && !toggle.current?.contains(event.target as Node)) setOpen(false); };
    document.addEventListener("keydown", dismiss);
    document.addEventListener("pointerdown", outside);
    return () => { document.removeEventListener("keydown", dismiss); document.removeEventListener("pointerdown", outside); };
  }, [open]);
  return <header className={`${styles.header} ${scrolled || open ? styles.solid : ""}`}>
    <div className={`container ${styles.inner}`}>
      <a href="#inicio" className={styles.logo} aria-label="Quechua Bolivia, inicio" onClick={() => setOpen(false)}>
        <Image src="/branding/logo.webp" width={190} height={45} alt="QUECHUA BOLIVIA" priority />
        <span className={styles.flag} role="img" aria-label="Bandera de Bolivia"><i /><i /><i /></span>
      </a>
      <nav id="main-navigation" aria-label="Navegación principal" ref={menu} className={`${styles.nav} ${open ? styles.open : ""}`}>
        {navigation.map((link) => <a key={link.href} href={link.href} aria-current={active === link.href ? "location" : undefined} onClick={() => { setOpen(false); setActive(link.href); }}>{link.label}</a>)}
      </nav>
      <a className={styles.cta} href="#coleccion">Encuentra tu equipo <ArrowUpRight size={15} /></a>
      <button ref={toggle} className={styles.menuButton} aria-label={open ? "Cerrar menú" : "Abrir menú"} aria-expanded={open} aria-controls="main-navigation" type="button" onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button>
    </div>
  </header>;
}
