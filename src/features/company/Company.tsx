import Image from "next/image";
import { ArrowUpRight, Compass, Mountain, Tent, Footprints } from "lucide-react";
import { site } from "@/config/site";
import { destinations } from "@/data/destinations";
import styles from "./Company.module.css";

export function Company() {
  return <section id="nosotros" className={styles.section} aria-labelledby="company-title">
    <div className={styles.photo}><picture><source media="(max-width: 700px)" srcSet={destinations[0].cardImage} /><Image src={destinations[0].image} alt={destinations[0].alt} fill sizes="(max-width: 700px) 100vw, 50vw" /></picture><div className={styles.photoShade} /><span className={styles.photoCaption}>PARQUE NACIONAL SAJAMA · ORURO, BOLIVIA</span><span className={styles.coordinates}><Mountain size={26} strokeWidth={1} /><span>EL CAMINO ES SOLO EL COMIENZO.<small>Foto: <a href={destinations[0].source} target="_blank" rel="noopener noreferrer">{destinations[0].author}</a> · <a href={destinations[0].licenseUrl} target="_blank" rel="noopener noreferrer">{destinations[0].license}</a></small></span></span></div>
    <div className={styles.content}><p className="eyebrow">QUECHUA BOLIVIA</p><h2 id="company-title">Más allá<br />del camino<span>.</span></h2><p className={styles.description}>{site.description}</p><div className={styles.values}><span><Mountain size={20} strokeWidth={1.25} />Montaña</span><span><Footprints size={20} strokeWidth={1.25} />Senderismo</span><span><Tent size={20} strokeWidth={1.25} />Camping</span><span><Compass size={20} strokeWidth={1.25} />Exploración</span></div><a className="text-link" href="#contacto">Conectemos con tu próxima aventura <ArrowUpRight size={16} /></a></div>
  </section>;
}
