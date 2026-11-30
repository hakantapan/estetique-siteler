import { and, desc, eq, lte, sql, type SQL } from "drizzle-orm";
import { unstable_cache } from "next/cache";
import { db } from "@/db";
import { blogKategori, blogYazi } from "@/db/schema";
import type { SiteKey } from "@/lib/site";
import type { DoktorSite } from "./doktor";

export type BlogKart = { slug: string; baslik: string; ozet: string | null; kapak: string | null; kategori: string | null; yayinTarihi: Date };
export type BlogDetay = BlogKart & { id: number; govde: string; yazar: string | null; seoBaslik: string | null; seoAciklama: string | null };

/** Yayındaki yazılar: durum yayında ve yayın tarihi gelmiş (tarihsiz kayıt yayında sayılmaz). Sitemap ve menü de bunu kullanır. */
export const blogYayinda = (site: SiteKey) =>
  and(eq(blogYazi.site, site), eq(blogYazi.durum, "yayinda"), lte(blogYazi.yayinTarihi, sql`now()`));

const kartAlanlari = {
  slug: blogYazi.slug,
  baslik: blogYazi.baslik,
  ozet: blogYazi.ozet,
  kapak: blogYazi.kapak,
  kategori: blogKategori.ad,
  yayinTarihi: blogYazi.yayinTarihi,
};

// unstable_cache sonucu JSON'a çevirir: Date önbellekten metin gelir, bu yüzden her çıkışta yeniden Date yapılır.
// Taslakta tarih boş olabilir (önizleme); o zaman bugün.
const tarih = <T extends { yayinTarihi: Date | string | null }>(x: T) => ({ ...x, yayinTarihi: new Date(x.yayinTarihi ?? Date.now()) });

// başka sitenin kategorisi (panel bunu kaydetmez, ama veri yine de sızmasın) eşleşmez
const kategoriEslesme = (site: DoktorSite) => and(eq(blogKategori.id, blogYazi.kategoriId), eq(blogKategori.site, site));

const listeOku = (site: DoktorSite) =>
  db
    .select(kartAlanlari)
    .from(blogYazi)
    .leftJoin(blogKategori, kategoriEslesme(site))
    .where(blogYayinda(site))
    .orderBy(desc(blogYazi.yayinTarihi), desc(blogYazi.id));

/** Yayındaki yazılar, yayın tarihine göre yeniden eskiye. Ana sayfayla aynı etiket ve süre. */
export async function getBlogListe(site: DoktorSite): Promise<BlogKart[]> {
  const liste = await unstable_cache(listeOku, ["blog-liste"], { tags: [`site:${site}`], revalidate: 60 })(site);
  return liste.map(tarih);
}

const detayAlanlari = { ...kartAlanlari, id: blogYazi.id, govde: blogYazi.govde, yazar: blogYazi.yazar, seoBaslik: blogYazi.seoBaslik, seoAciklama: blogYazi.seoAciklama };

async function yaziSorgu(site: DoktorSite, kosul: SQL | undefined) {
  const [x] = await db.select(detayAlanlari).from(blogYazi).leftJoin(blogKategori, kategoriEslesme(site)).where(kosul);
  return x ?? null;
}

async function yaziOku(site: DoktorSite, slug: string) {
  const x = await yaziSorgu(site, and(blogYayinda(site), eq(blogYazi.slug, slug)));
  // veritabanı karşılaştırması harf duyarsız: yalnız kayıttaki tam yazım eşleşir (tedavi rotasındaki gibi)
  return x?.slug === slug ? x : null;
}

/**
 * Yayındaki yazı; yoksa, yayında değilse, tarihi gelmemişse ya da slug'ın harf yazımı farklıysa null. Ana sayfayla aynı etiket ve süre.
 * Her slug ayrı önbellek kaydı açar: rota, slug'ı getBlogListe'deki listeyle doğruladıktan sonra çağırmalı.
 */
export async function getBlogYazi(site: DoktorSite, slug: string): Promise<BlogDetay | null> {
  const x = await unstable_cache(yaziOku, ["blog-yazi"], { tags: [`site:${site}`], revalidate: 60 })(site, slug);
  return x && tarih(x);
}

/** Panel önizlemesi: durumdan bağımsız, kaydedilmiş hâl; önbelleksiz. Yetki çağıranın işidir. */
export async function getBlogTaslak(site: DoktorSite, id: number): Promise<BlogDetay | null> {
  const x = await yaziSorgu(site, and(eq(blogYazi.site, site), eq(blogYazi.id, id)));
  return x && tarih(x);
}
