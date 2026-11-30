import type { MetadataRoute } from "next";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { tedavi } from "@/db/schema";
import { getSiteKey, siteDomain, type SiteKey } from "@/lib/site";

/** Yayındaki sayfalar: ana sayfa, /hakkimda ve detayı yayında olan tedaviler. Politika sayfaları noindex olduğundan yok. */
export async function sitemapGirdileri(site: SiteKey): Promise<MetadataRoute.Sitemap> {
  if (site === "scarlet") return []; // henüz sayfası yok (bakımda)
  const kok = `https://${siteDomain(site)}`;
  const slugs = await db
    .select({ slug: tedavi.slug })
    .from(tedavi)
    .where(and(eq(tedavi.site, site), eq(tedavi.yayinda, true), eq(tedavi.detayYayinda, true)))
    .orderBy(asc(tedavi.sira), asc(tedavi.id));
  return [`${kok}/`, `${kok}/hakkimda`, ...slugs.map((t) => `${kok}/tedaviler/${t.slug}`)].map((url) => ({ url }));
}

// getSiteKey() istek başlığını okuduğundan çıktı önbelleğe alınmaz; her alan adı kendi sitemap'ini alır.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  return sitemapGirdileri(await getSiteKey());
}
