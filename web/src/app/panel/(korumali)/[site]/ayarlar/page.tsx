import { asc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { siteMetin } from "@/data/doktor";
import { db } from "@/db";
import { siteAyar, tedavi } from "@/db/schema";
import { requireSite } from "@/lib/panel/yetki";
import { AyarFormu } from "./AyarFormu";

export default async function Ayarlar({ params }: PageProps<"/panel/[site]/ayarlar">) {
  const { site } = await requireSite((await params).site);
  const [[kayit], tedaviler] = await Promise.all([
    db.select().from(siteAyar).where(eq(siteAyar.site, site)),
    db.select({ slug: tedavi.slug, ad: tedavi.ad }).from(tedavi).where(eq(tedavi.site, site)).orderBy(asc(tedavi.ad)),
  ]);
  if (!kayit) notFound();
  return (
    <>
      <h1>Site ayarları</h1>
      {/* key: site seçiciyle aynı sayfada başka siteye geçilince form durumu (footer satırları, yazılanlar) sıfırlansın */}
      <AyarFormu key={site} site={site} ayar={kayit.veri} metin={siteMetin(kayit.veri, site)} tedaviler={tedaviler} />
    </>
  );
}
