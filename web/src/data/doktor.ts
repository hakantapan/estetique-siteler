import { and, asc, count, eq, ne, type SQL } from "drizzle-orm";
import { unstable_cache } from "next/cache";
import { notFound } from "next/navigation";
import { db } from "@/db";
import * as t from "@/db/schema";
import type { HakkimdaSayfa, SiteAyar, SiteMetin, TedaviDetay } from "@/db/schema";
import { getSiteKey } from "@/lib/site";
import { blogYayinda } from "./blog";

export type DoktorSite = "jehat" | "betul";

/** İstekteki doktor sitesi; Scarlet bakımda (site_ayar kaydı yok) olduğundan proxy isteklerini /bakim'e yazar, buraya ulaşan Scarlet yolları 404. */
export async function doktorSitesi(): Promise<DoktorSite> {
  const site = await getSiteKey();
  return site === "scarlet" ? notFound() : site;
}

/** `site_ayar.veri.metin` yokken (eski kayıt) kullanılan metinler; tohum da bunu yazar. */
export const METIN: Record<DoktorSite, SiteMetin> = {
  jehat: {
    menuOne: { baslik: "Ücretsiz konsültasyon", metin: "Fotoğraf ve kısa bir görüşmeyle size uygun işlemi birlikte belirleyelim." },
    hizmetAlt: "{k} başlıkta {n} tedavi ve uygulama. Hangi yöntemin size uygun olduğunu ilk görüşmede birlikte belirliyoruz.",
    birim: { varsayilan: "tedavi" },
    hizmetSon: { vurgu: "İlk konsültasyon ücretsiz.", metin: "Dr. Jehat Kızılkan fotoğraf ve analizle size uygun planı önerir.", buton: "Konsültasyon talep et →" },
    plan: "operasyon",
    hakkimdaIkinci: { href: "/#iletisim", metin: "Konsültasyon al" },
    slogan: ["Doğal sonucun ", "cerrahi", " mimarisi."],
    footerEk: "Yüz, meme ve vücut estetiği.",
    talep: "Konsültasyon talep et",
  },
  betul: {
    menuOne: { baslik: "Mezoterapi protokolü", metin: "Seans sayısı ve karışım, muayenede cildinize göre belirlenir." },
    hizmetAlt: "{k} başlıkta {n} mezoterapi uygulaması. Hangi yöntemin size uygun olduğunu muayenede birlikte belirliyoruz.",
    birim: { varsayilan: "uygulama" },
    hizmetSon: { vurgu: "Protokol size özel.", metin: "Seans sayısı ve karışım, muayenede cildinize göre belirlenir.", buton: "Muayene talep et →" },
    plan: "tedavi",
    hakkimdaIkinci: { href: "https://doi.org/10.1080/15569527.2024.2442584", metin: "Uluslararası yayın ↗", dis: true },
    slogan: ["Sağlıklı cildin ", "bilimsel", " yolu."],
    footerEk: "Klinik dermatoloji, medikal estetik ve lazer uygulamaları.",
    talep: "Muayene talep et",
  },
};

/** Panelden kaydedilmiş metin; yoksa koddaki varsayılan. */
export const siteMetin = (ayar: SiteAyar, site: DoktorSite): SiteMetin => ayar.metin ?? METIN[site];

export type DoktorSayfa = Awaited<ReturnType<typeof oku>> & { metin: SiteMetin };

async function oku(site: DoktorSite) {
  const ayar = await db.query.siteAyar.findFirst({ where: eq(t.siteAyar.site, site) });
  const ozgecmis = await db.query.ozgecmis.findFirst({ where: eq(t.ozgecmis.site, site) });
  if (!ayar || !ozgecmis) throw new Error(`${site}: site_ayar/ozgecmis kaydı yok (scripts/seed.ts çalıştırıldı mı?)`);
  const [kategoriler, tedaviler, sss, konular, videolar, [blog]] = await Promise.all([
    db.select().from(t.tedaviKategori).where(eq(t.tedaviKategori.site, site)).orderBy(asc(t.tedaviKategori.sira), asc(t.tedaviKategori.id)),
    db
      .select({
        kategoriId: t.tedavi.kategoriId,
        ad: t.tedavi.ad,
        slug: t.tedavi.slug,
        oneCikar: t.tedavi.oneCikar,
        oneCikarSira: t.tedavi.oneCikarSira,
        detay: t.tedavi.detayYayinda,
      })
      .from(t.tedavi)
      .where(and(eq(t.tedavi.site, site), eq(t.tedavi.yayinda, true)))
      .orderBy(asc(t.tedavi.sira), asc(t.tedavi.id)),
    db.select({ soru: t.sss.soru, cevap: t.sss.cevap }).from(t.sss).where(eq(t.sss.site, site)).orderBy(asc(t.sss.sira), asc(t.sss.id)),
    db.select({ soru: t.konu.soru, cevap: t.konu.cevap }).from(t.konu).where(eq(t.konu.site, site)).orderBy(asc(t.konu.sira), asc(t.konu.id)),
    db
      .select({ url: t.video.url, baslik: t.video.baslik, kapak: t.video.kapak })
      .from(t.video)
      .where(eq(t.video.site, site))
      .orderBy(asc(t.video.sira), asc(t.video.id)),
    db.select({ n: count() }).from(t.blogYazi).where(blogYayinda(site)),
  ]);
  return {
    site,
    ayar: ayar.veri,
    ozgecmis: ozgecmis.veri,
    kategoriler: kategoriler.map(({ id, ad, aciklama, renk, cizim, genis, birim }) => ({
      ad,
      aciklama,
      renk,
      cizim,
      genis,
      birim,
      tedaviler: tedaviler.filter((x) => x.kategoriId === id).map(({ ad, slug, detay }) => ({ ad, slug, detay })),
      // kartta görünenler kendi sırasıyla (eski sayfada menü sırasından farklı)
      oneCikanlar: tedaviler
        .filter((x) => x.kategoriId === id && x.oneCikar)
        .sort((a, b) => (a.oneCikarSira ?? Infinity) - (b.oneCikarSira ?? Infinity))
        .map(({ ad, slug, detay }) => ({ ad, slug, detay })),
    })),
    sss,
    konular,
    videolar,
    blogVar: blog.n > 0, // menüde Blog bağlantısı yalnız yayında yazı varken
  };
}

/** Doktor ana sayfasının tüm içeriği; 60 sn önbellekli, panel `revalidateTag("site:<anahtar>")` ile hemen tazeler. */
export async function getDoktorSayfa(site: DoktorSite): Promise<DoktorSayfa> {
  // oku doğrudan verilir: anahtar fonksiyon metnini içerir, kod değişince eski şekilli önbellek kaydı okunmaz
  const veri = await unstable_cache(oku, ["doktor-sayfa"], { tags: [`site:${site}`], revalidate: 60 })(site);
  return { ...veri, metin: siteMetin(veri.ayar, site) };
}

/** Hakkımda sayfası: ana sayfa verisi + özgeçmişin `sayfa` alanı (aynı önbellek kaydı); alan yoksa 404. */
export async function getHakkimda(site: DoktorSite): Promise<DoktorSayfa & { hakkimda: HakkimdaSayfa }> {
  const s = await getDoktorSayfa(site);
  return s.ozgecmis.sayfa ? { ...s, hakkimda: s.ozgecmis.sayfa } : notFound();
}

export type TedaviSayfa = {
  tedavi: {
    ad: string;
    slug: string;
    kapak: string | null;
    kisaAciklama: string | null;
    seoBaslik: string | null;
    seoAciklama: string | null;
    detay: TedaviDetay;
  };
  kategori: { ad: string };
  kardesler: { ad: string; slug: string; detay: boolean }[];
};

/** Tedavi + kategori + kardeşler; koşul tedaviyi seçer (yayındaki sayfa: slug + yayında; panel önizlemesi: id). */
async function tedaviSorgu(site: DoktorSite, kosul: SQL | undefined): Promise<TedaviSayfa | null> {
  const [x] = await db
    .select({
      ad: t.tedavi.ad,
      slug: t.tedavi.slug,
      kapak: t.tedavi.kapak,
      kisaAciklama: t.tedavi.kisaAciklama,
      seoBaslik: t.tedavi.seoBaslik,
      seoAciklama: t.tedavi.seoAciklama,
      detay: t.tedavi.detay,
      kategoriId: t.tedavi.kategoriId,
      kategori: t.tedaviKategori.ad,
    })
    .from(t.tedavi)
    .innerJoin(t.tedaviKategori, eq(t.tedaviKategori.id, t.tedavi.kategoriId))
    .where(and(eq(t.tedavi.site, site), kosul));
  if (!x) return null;
  const kardesler = await db
    .select({ ad: t.tedavi.ad, slug: t.tedavi.slug, detay: t.tedavi.detayYayinda })
    .from(t.tedavi)
    .where(and(eq(t.tedavi.kategoriId, x.kategoriId), eq(t.tedavi.yayinda, true), ne(t.tedavi.slug, x.slug)))
    .orderBy(asc(t.tedavi.sira), asc(t.tedavi.id));
  // slug satırdan: karşılaştırma büyük/küçük harfe duyarsız, canonical kayıttaki yazımla çıkmalı
  const { ad, slug: kayitSlug, kapak, kisaAciklama, seoBaslik, seoAciklama, detay, kategori } = x;
  return { tedavi: { ad, slug: kayitSlug, kapak, kisaAciklama, seoBaslik, seoAciklama, detay: detay ?? {} }, kategori: { ad: kategori }, kardesler };
}

const tedaviOku = (site: DoktorSite, slug: string) =>
  tedaviSorgu(site, and(eq(t.tedavi.slug, slug), eq(t.tedavi.yayinda, true), eq(t.tedavi.detayYayinda, true)));

/** Panel önizlemesi: yayında olup olmamasına bakmadan kaydedilmiş hâl; önbelleksiz. Yetki çağıranın işidir. */
export const getTedaviTaslak = (site: DoktorSite, id: number) => tedaviSorgu(site, eq(t.tedavi.id, id));

/**
 * Tedavi detay sayfası; tedavi yoksa, yayında değilse ya da detayı yayında değilse null. Ana sayfayla aynı etiket ve süre.
 * Her slug ayrı önbellek kaydı açar: rota, slug'ı getDoktorSayfa'daki listeyle doğruladıktan sonra çağırmalı.
 */
export async function getTedaviDetay(site: DoktorSite, slug: string): Promise<TedaviSayfa | null> {
  return unstable_cache(tedaviOku, ["tedavi-detay"], { tags: [`site:${site}`], revalidate: 60 })(site, slug);
}
