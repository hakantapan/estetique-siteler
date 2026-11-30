import type { MetadataRoute } from "next";
import { and, asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { blogYayinda } from "@/data/blog";
import { blogYazi, tedavi } from "@/db/schema";
import { getSiteKey, siteDomain, type SiteKey } from "@/lib/site";

/** Yayındaki sayfalar: ana sayfa, /hakkimda, detayı yayında olan tedaviler ve (yazı varsa) /blog ile yazıları. Politika sayfaları noindex olduğundan yok. */
export async function sitemapGirdileri(site: SiteKey): Promise<MetadataRoute.Sitemap> {
  if (site === "scarlet") return []; // henüz sayfası yok (bakımda)
  const kok = `https://${siteDomain(site)}`;
  const slugs = await db
    .select({ slug: tedavi.slug })
    .from(tedavi)
    .where(and(eq(tedavi.site, site), eq(tedavi.yayinda, true), eq(tedavi.detayYayinda, true)))
    .orderBy(asc(tedavi.sira), asc(tedavi.id));
  const yazilar = await db.select({ slug: blogYazi.slug }).from(blogYazi).where(blogYayinda(site)).orderBy(desc(blogYazi.yayinTarihi), desc(blogYazi.id));
  return [
    `${kok}/`,
    `${kok}/hakkimda`,
    ...(yazilar.length ? [`${kok}/blog`] : []),
    ...slugs.map((t) => `${kok}/tedaviler/${t.slug}`),
    ...yazilar.map((y) => `${kok}/blog/${y.slug}`),
  ].map((url) => ({ url }));
}

// getSiteKey() istek başlığını okuduğundan çıktı önbelleğe alınmaz; her alan adı kendi sitemap'ini alır.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  return sitemapGirdileri(await getSiteKey());
}
