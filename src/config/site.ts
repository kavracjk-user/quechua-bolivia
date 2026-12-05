export const site = {
  name: "QUECHUA BOLIVIA",
  slogan: "Más allá del camino.",
  description: "Somos una tienda especializada en indumentaria y equipamiento outdoor, pensada para quienes disfrutan del senderismo, el trekking, la montaña y la vida al aire libre.",
  whatsapp: "+59177105330" as string | null,
  email: null as string | null,
  social: [] as { name: string; url: string }[],
  address: null as string | null,
  hours: null as string | null,
  url: (process.env.NEXT_PUBLIC_SITE_URL || null) as string | null,
  demo: false,
  seo: {
    title: "QUECHUA BOLIVIA | Más allá del camino",
    description: "Descubre indumentaria y equipamiento para senderismo, trekking, montañismo y camping. Explora la colección outdoor de QUECHUA BOLIVIA.",
  },
};

export const navigation = [
  { label: "Inicio", href: "#inicio" },
  { label: "Colección", href: "#coleccion" },
  { label: "Actividades", href: "#actividades" },
  { label: "Nosotros", href: "#nosotros" },
  { label: "Contacto", href: "#contacto" },
];
