import { ArrowDownRight, MapPin, Clock, Mail } from "lucide-react";
import { site } from "@/config/site";
import { WhatsAppButton } from "./components/ContactProvider";
import styles from "./ContactSection.module.css";

export function Contact() {
  return <section id="contacto" className={styles.section} aria-labelledby="contact-title"><div className={`container ${styles.inner}`}>
    <div><p className="eyebrow">EL PRÓXIMO PASO ES TUYO</p><h2 id="contact-title">¿Listo para tu<br className={styles.mobileBreak} /> próxima aventura<span>?</span></h2><p className={styles.subtitle}>Encuentra el equipo que va contigo y con tu ruta.</p></div>
    <div className={styles.action}><WhatsAppButton className="button button-primary">Escríbenos por WhatsApp</WhatsAppButton><span>{site.demo || !site.whatsapp ? "VERSIÓN DEMOSTRATIVA · CONTACTO PRÓXIMAMENTE" : "CONVERSEMOS SOBRE TU PRÓXIMA RUTA"}</span></div><ArrowDownRight className={styles.decor} size={85} strokeWidth={.6} aria-hidden="true" />
    {(site.address || site.hours || site.email || site.social.length > 0) && <div className={styles.info}>{site.address && <p><MapPin size={16} />{site.address}</p>}{site.hours && <p><Clock size={16} />{site.hours}</p>}{site.email && <a href={`mailto:${site.email}`}><Mail size={16} />{site.email}</a>}{site.social.map((social) => <a href={social.url} key={social.name} target="_blank" rel="noopener noreferrer">{social.name}</a>)}</div>}
  </div></section>;
}
