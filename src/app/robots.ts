import type { MetadataRoute } from "next";
import { site } from "@/config/site";

export const dynamic = "force-static";
export default function robots(): MetadataRoute.Robots {
  const canIndex = !site.demo && !!site.url;
  return { rules: { userAgent: "*", ...(canIndex ? { allow: "/" } : { disallow: "/" }) }, ...(canIndex ? { sitemap: `${site.url}/sitemap.xml` } : {}) };
}
