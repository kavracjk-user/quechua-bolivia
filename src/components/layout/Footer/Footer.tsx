import Image from "next/image";
import { ArrowUp, Mountain } from "lucide-react";
import { navigation, site } from "@/config/site";
import { destinations } from "@/data/destinations";
import styles from "./Footer.module.css";

export function Footer() {
  return <footer className={styles.footer}><div className="container">
    <div className={styles.top}><div className={styles.brand}><a href="#inicio" aria-label="Quechua Bolivia, volver al inicio"><Image src="/branding/logo.webp" alt="QUECHUA BOLIVIA" width={210} height={50} /></a><p>Más allá del camino.</p><span className={styles.flag} role="img" aria-label="Bandera de Bolivia"><i /><i /><i /></span></div>
      <div className={styles.links}><p>EXPLORA</p><nav aria-label="Navegación al pie">{navigation.slice(0, 3).map((link) => <a href={link.href} key={link.href}>{link.label}</a>)}</nav></div>
      <div className={styles.links}><p>CONECTA</p><nav aria-label="Información de la tienda"><a href="#nosotros">Sobre nosotros</a><a href="#contacto">Hablemos de aventura</a>{site.social.map((link) => <a href={link.url} key={link.name} target="_blank" rel="noopener noreferrer">{link.name}</a>)}</nav></div>
      <div className={styles.manifesto}><Mountain size={49} strokeWidth={.7} /><p>El mejor lugar<br />está allá afuera.</p><a href="#inicio" className={styles.backTop} aria-label="Volver al inicio"><ArrowUp size={16} /></a></div>
    </div>
    <details className={styles.photoCredits}><summary>Fotografías de Bolivia · Créditos y licencias</summary><p>Fotografías reales. Versiones WebP redimensionadas y recortadas para la web; las imágenes conservan sus respectivas licencias.</p>{destinations.map((destination) => <p key={destination.id}><a href={destination.source} target="_blank" rel="noopener noreferrer">{destination.name}</a> — {destination.author} · <a href={destination.licenseUrl} target="_blank" rel="noopener noreferrer">{destination.license}</a></p>)}</details>
    <div className={styles.bottom}><p>© {new Date().getFullYear()} Quechua Bolivia. Todos los derechos reservados.</p><span>{site.demo ? "OUTDOOR ESSENTIAL · VERSIÓN DEMOSTRATIVA" : "OUTDOOR ESSENTIAL"}</span><span>HECHO PARA EXPLORAR.</span></div>
  </div></footer>;
}
