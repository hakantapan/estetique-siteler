import { and, asc, eq } from "drizzle-orm";
import { unstable_cache } from "next/cache";
import { db } from "@/db";
import * as t from "@/db/schema";

export type DoktorSite = "jehat" | "betul";

/** Ana sayfanın veritabanında alanı olmayan metinleri; panel modülleri gelince tablolara taşınabilir. */
type SiteMetin = {
  menuOne: { baslik: string; metin: string }; // İşlemler menüsündeki öne çıkan kutu
  hizmetAlt: string; // {k} = başlık sayısı (yazıyla), {n} = tedavi sayısı
  birim: { varsayilan: string; kategori?: Record<string, string> }; // kart sayacı: "16 tedavi" / "08 uygulama"
  hizmetSon: { vurgu: string; metin: string; buton: string };
  plan: string; // "size uygun ___ planı"
  hakkimdaIkinci: { href: string; metin: string; dis?: boolean };
  slogan: [string, string, string];
  footerEk: string; // footer açıklamasının unvandan sonraki cümlesi
};

const METIN: Record<DoktorSite, SiteMetin> = {
  jehat: {
    menuOne: { baslik: "Ücretsiz konsültasyon", metin: "Fotoğraf ve kısa bir görüşmeyle size uygun işlemi birlikte belirleyelim." },
    hizmetAlt: "{k} başlıkta {n} tedavi ve uygulama. Hangi yöntemin size uygun olduğunu ilk görüşmede birlikte belirliyoruz.",
    birim: { varsayilan: "tedavi", kategori: { "Medikal Estetik": "uygulama" } },
    hizmetSon: { vurgu: "İlk konsültasyon ücretsiz.", metin: "Dr. Jehat Kızılkan fotoğraf ve analizle size uygun planı önerir.", buton: "Konsültasyon talep et →" },
    plan: "operasyon",
    hakkimdaIkinci: { href: "/#iletisim", metin: "Konsültasyon al" },
    slogan: ["Doğal sonucun ", "cerrahi", " mimarisi."],
    footerEk: "Yüz, meme ve vücut estetiği.",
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
  },
};

export type DoktorSayfa = Awaited<ReturnType<typeof oku>> & { metin: SiteMetin };

async function oku(site: DoktorSite) {
  const ayar = await db.query.siteAyar.findFirst({ where: eq(t.siteAyar.site, site) });
  const ozgecmis = await db.query.ozgecmis.findFirst({ where: eq(t.ozgecmis.site, site) });
  if (!ayar || !ozgecmis) throw new Error(`${site}: site_ayar/ozgecmis kaydı yok (scripts/seed.ts çalıştırıldı mı?)`);
  const [kategoriler, tedaviler, sss, konular, videolar] = await Promise.all([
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
  ]);
  return {
    site,
    ayar: ayar.veri,
    ozgecmis: ozgecmis.veri,
    kategoriler: kategoriler.map(({ id, ad, aciklama, renk, cizim, genis }) => ({
      ad,
      aciklama,
      renk,
      cizim,
      genis,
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
  };
}

/** Doktor ana sayfasının tüm içeriği; 60 sn önbellekli, panel `revalidateTag("site:<anahtar>")` ile hemen tazeler. */
export async function getDoktorSayfa(site: DoktorSite): Promise<DoktorSayfa> {
  // oku doğrudan verilir: anahtar fonksiyon metnini içerir, kod değişince eski şekilli önbellek kaydı okunmaz
  const veri = await unstable_cache(oku, ["doktor-sayfa"], { tags: [`site:${site}`], revalidate: 60 })(site);
  return { ...veri, metin: METIN[site] };
}
