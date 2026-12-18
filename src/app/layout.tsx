import type { Metadata, Viewport } from "next";
import { site } from "@/config/site";
import { ContactProvider } from "@/features/contact/components/ContactProvider";
import "./globals.css";

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#101712" };

export const metadata: Metadata = {
  title: site.seo.title,
  description: site.seo.description,
  ...(site.url ? { metadataBase: new URL(site.url), alternates: { canonical: "/" } } : {}),
  robots: { index: !site.demo && !!site.url, follow: !site.demo && !!site.url },
  openGraph: { title: site.seo.title, description: site.seo.description, locale: "es_BO", type: "website", siteName: site.name, ...(site.url ? { images: [{ url: "/images/bolivia/sajama-national-park.webp", width: 1920, height: 1398, alt: "Más allá del camino · Quechua Bolivia" }] } : {}) },
  twitter: { card: "summary_large_image", title: site.seo.title, description: site.seo.description, ...(site.url ? { images: ["/images/bolivia/sajama-national-park.webp"] } : {}) },
  icons: { icon: "/icon.svg" },
};

/** Si la dirección trae ?producto=, se tapa la portada hasta que el visor del producto esté abierto (evita el parpadeo al refrescar). */
const OPENING_SCRIPT = "try{if(/[?&]producto=/.test(location.search)){var d=document.documentElement;d.setAttribute('data-abriendo','1');setTimeout(function(){d.removeAttribute('data-abriendo')},8000)}}catch(e){}";

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="es-BO" suppressHydrationWarning><head><script dangerouslySetInnerHTML={{ __html: OPENING_SCRIPT }} /></head><body><a href="#contenido" className="skip-link">Saltar al contenido</a><ContactProvider>{children}</ContactProvider></body></html>;
}
