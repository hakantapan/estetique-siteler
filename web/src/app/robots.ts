import type { MetadataRoute } from "next";
import { bakimdaMi } from "@/lib/bakim";
import { getSiteKey, siteDomain } from "@/lib/site";

// Proxy /robots.txt'i bakımdan muaf tutar; bakımdaki site (Scarlet dahil) tümüyle kapalı kalır.
export default async function robots(): Promise<MetadataRoute.Robots> {
  const site = await getSiteKey();
  if (await bakimdaMi(site)) return { rules: { userAgent: "*", disallow: "/" } };
  return { rules: { userAgent: "*", allow: "/", disallow: "/panel" }, sitemap: `https://${siteDomain(site)}/sitemap.xml` };
}
