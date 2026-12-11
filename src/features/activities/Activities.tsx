import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import { activities } from "@/data/activities";
import { ActivityLink } from "./ActivityLink";
import styles from "./Activities.module.css";

export function Activities() {
  return <section id="actividades" className={styles.section} aria-labelledby="activities-title">
    <div className="container">
      <div className={styles.heading}><div><p className="eyebrow">HAZ ESPACIO PARA LA AVENTURA</p><h2 id="activities-title" className="section-title">Afuera hay mucho por vivir.</h2></div><p>La naturaleza pone el escenario.<br />Tú eliges la aventura.</p></div>
      <div className={styles.grid}>{activities.map((activity, index) => <div key={activity.name} className={styles.tile}><ActivityLink categoryId={activity.categoryId} className={styles.card}>
        <Image src={activity.destination.cardImage} alt={activity.destination.alt} fill sizes="(max-width: 600px) 45vw, 24vw" />
        <span className={styles.shade} /><span className={styles.number}>0{index + 1} / {activity.destination.name}</span><div className={styles.copy}><p>{activity.subtitle}</p><h3>{activity.name}</h3></div><span className={styles.arrow}><ArrowUpRight size={19} /></span>
      </ActivityLink><p className={styles.credit}><a href={activity.destination.source} target="_blank" rel="noopener noreferrer">{activity.destination.author}</a> · <a href={activity.destination.licenseUrl} target="_blank" rel="noopener noreferrer">{activity.destination.license}</a></p></div>)}</div>
    </div>
  </section>;
}
