import type { Metadata } from "next";
import { site } from "@/config/site";
import { ContactProvider } from "@/features/contact/components/ContactProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: site.seo.title,
  description: site.seo.description,
  ...(site.url ? { metadataBase: new URL(site.url), alternates: { canonical: "/" } } : {}),
  robots: { index: !site.demo && !!site.url, follow: !site.demo && !!site.url },
  openGraph: { title: site.seo.title, description: site.seo.description, locale: "es_BO", type: "website", siteName: site.name, ...(site.url ? { images: [{ url: "/images/bolivia/sajama-national-park.webp", width: 1920, height: 1398, alt: "Más allá del camino · Quechua Bolivia" }] } : {}) },
  twitter: { card: "summary_large_image", title: site.seo.title, description: site.seo.description, ...(site.url ? { images: ["/images/bolivia/sajama-national-park.webp"] } : {}) },
  icons: { icon: "/icon.svg" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="es-BO"><body><a href="#contenido" className="skip-link">Saltar al contenido</a><ContactProvider>{children}</ContactProvider></body></html>;
}
