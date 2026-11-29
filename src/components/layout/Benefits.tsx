import { Compass, MessageCircle, Mountain, Footprints } from "lucide-react";
import styles from "./Benefits.module.css";

const benefits = [
  { icon: Mountain, title: "Espíritu de montaña", text: "La aventura es parte de nosotros" },
  { icon: Compass, title: "Encuentra tu equipo", text: "Indumentaria y equipamiento outdoor" },
  { icon: MessageCircle, title: "Hablemos de tu ruta", text: "Consulta los detalles de cada producto" },
  { icon: Footprints, title: "Explora a tu ritmo", text: "Sin registros ni complicaciones" },
];

export function Benefits() {
  return <div className={styles.bar}><div className={`container ${styles.grid}`}>{benefits.map(({ icon: Icon, title, text }) => <div className={styles.item} key={title}><Icon size={29} strokeWidth={1.2} /><div><p>{title}</p><span>{text}</span></div></div>)}</div></div>;
}
