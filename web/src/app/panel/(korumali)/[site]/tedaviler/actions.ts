"use server";

import { and, asc, count, eq, ne } from "drizzle-orm";
import type { TedaviSayfa } from "@/data/doktor";
import { db } from "@/db";
import { tedavi, tedaviKategori, type TedaviDetay } from "@/db/schema";
import { guvenliUrl, satirNolari } from "@/lib/panel/dogrula";
import { yenile } from "@/lib/panel/yenile";
import { dbYaz } from "@/lib/panel/dbHata";
import { requireSite, type PanelSite } from "@/lib/panel/yetki";
import { slugify } from "@/lib/slug";

export type KayitSonuc = { ok: true; id: number } | { ok: false; hatalar: Record<string, string> };
export type IslemSonuc = { ok: true } | { ok: false; hata: string };

const BOS = "Bu alan boş bırakılamaz.";
const RENKLER = ["koyu", "bordo", "acik"] as const;

/** FormData okuyucu: düz metin alanları kırpılır, uzunluk sınırı aşılırsa hata anahtarı alan adıdır. */
function okuyucu(form: FormData) {
  const hatalar: Record<string, string> = {};
  const al = (k: string, maks = 0) => {
    const v = String(form.get(k) ?? "").trim();
    if (maks && v.length > maks) hatalar[k] = `En fazla ${maks} karakter.`;
    return v;
  };
  const onay = (k: string) => form.get(k) === "on";
  const id = (v: string) => (/^\d{1,9}$/.test(v) ? Number(v) : 0);
  return { hatalar, al, onay, id };
}

const idGecerli = (id: unknown): id is number => Number.isSafeInteger(id) && (id as number) > 0;

/** Detay alanları; boş satır ve boş bölüm saklanmaz (sayfa boş bölüm çizmesin). */
function detayCoz({ al, hatalar }: ReturnType<typeof okuyucu>, form: FormData): TedaviDetay {
  const paragraflar = (liste: string) => satirNolari(form, liste).map((n) => al(`${liste}.${n}`)).filter(Boolean);
  const satirlar = <K extends string>(liste: string, alanlar: readonly [K, K]) =>
    satirNolari(form, liste)
      .map((n) => Object.fromEntries(alanlar.map((a) => [a, al(`${liste}.${n}.${a}`)])) as Record<K, string>)
      .filter((x) => alanlar.some((a) => x[a]));
  const giris = al("detay.uygunluk.giris");
  const liste = paragraflar("detay.uygunluk.liste");
  const guncelleme = al("detay.guncelleme");
  // 2026-02-30 gibi taşan günler de reddedilir (Date onu 2 Mart'a çevirir)
  if (guncelleme && !(/^\d{4}-\d{2}-\d{2}$/.test(guncelleme) && !isNaN(Date.parse(guncelleme)) && new Date(guncelleme).toISOString().startsWith(guncelleme))) {
    hatalar["detay.guncelleme"] = "Geçerli bir tarih girin.";
  }
  const d: TedaviDetay = {
    baslik: al("detay.baslik", 200),
    ozet: al("detay.ozet"),
    kisaca: satirlar("detay.kisaca", ["etiket", "deger"]),
    hakkinda: paragraflar("detay.hakkinda"),
    uygunluk: giris || liste.length ? { giris, liste } : undefined,
    surec: satirlar("detay.surec", ["baslik", "metin"]),
    iyilesme: paragraflar("detay.iyilesme"),
    sss: satirlar("detay.sss", ["soru", "cevap"]),
    guncelleme,
  };
  // boş değerler anahtarıyla birlikte düşer: sayfa `detay.baslik ?? ad` ve `d.uygunluk &&` ile varlığa bakar
  return Object.fromEntries(Object.entries(d).filter(([, v]) => v !== undefined && v !== "" && !(Array.isArray(v) && !v.length))) as TedaviDetay;
}

/** Tedavi formunu kaydeder (id null → yeni). Site, istemci alanından değil bağlı parametreden alınır ve yetkisi denetlenir. */
export async function tedaviKaydet(siteAdi: string, id: number | null, form: FormData): Promise<KayitSonuc> {
  const { site } = await requireSite(siteAdi);
  // eşzamanlı iki kayıt aynı adresi seçerse benzersiz indeks yakalar
  return dbYaz("tedaviKaydet", () => tedaviYaz(site, id, form), { slug: "Bu adres bu sitede zaten kullanılıyor." });
}

async function tedaviYaz(site: PanelSite, id: number | null, form: FormData): Promise<KayitSonuc> {
  if (id !== null && !idGecerli(id)) return { ok: false, hatalar: { form: "Tedavi bulunamadı." } };
  if (id !== null && !(await db.select({ id: tedavi.id }).from(tedavi).where(and(eq(tedavi.id, id), eq(tedavi.site, site)))).length) {
    return { ok: false, hatalar: { form: "Tedavi bulunamadı." } };
  }
  const o = okuyucu(form);
  const { hatalar, al, onay } = o;

  const ad = al("ad", 160);
  if (!ad) hatalar.ad = BOS;
  const slug = slugify(al("slug") || ad);
  if (!slug) hatalar.slug = "Geçerli bir adres girin.";
  else if (slug.length > 160) hatalar.slug = "En fazla 160 karakter.";
  else if (
    (await db.select({ id: tedavi.id }).from(tedavi).where(and(eq(tedavi.site, site), eq(tedavi.slug, slug), id ? ne(tedavi.id, id) : undefined))).length
  ) {
    hatalar.slug = "Bu adres bu sitede zaten kullanılıyor.";
  }
  const kategoriId = o.id(al("kategoriId"));
  if (!kategoriId || !(await db.select({ id: tedaviKategori.id }).from(tedaviKategori).where(and(eq(tedaviKategori.id, kategoriId), eq(tedaviKategori.site, site)))).length) {
    hatalar.kategoriId = "Bir kategori seçin.";
  }
  const oneCikar = onay("oneCikar");
  const siraMetin = al("oneCikarSira");
  if (siraMetin && !/^\d{1,4}$/.test(siraMetin)) hatalar.oneCikarSira = "0 ya da daha büyük bir tam sayı girin.";
  const kapak = al("kapak", 500);
  if (!guvenliUrl(kapak)) hatalar.kapak = "Geçerli bir bağlantı girin (https://…).";
  const detay = detayCoz(o, form);
  const detayYayinda = onay("detayYayinda");
  if (detayYayinda && (!detay.baslik || !detay.hakkinda?.length)) hatalar.detayYayinda = "Detay sayfası için başlık ve en az bir paragraf gerekli.";

  const veri = {
    ad,
    slug,
    kategoriId,
    yayinda: onay("yayinda"),
    oneCikar,
    oneCikarSira: oneCikar && siraMetin ? Number(siraMetin) : null,
    kisaAciklama: al("kisaAciklama") || null,
    kapak: kapak || null,
    seoBaslik: al("seoBaslik", 200) || null,
    seoAciklama: al("seoAciklama", 400) || null,
    detay,
    detayYayinda,
  };
  if (Object.keys(hatalar).length) return { ok: false, hatalar };

  let yeniId = id;
  if (id) await db.update(tedavi).set(veri).where(and(eq(tedavi.id, id), eq(tedavi.site, site)));
  else {
    // yeni tedavi kategorisinin sonuna eklenir
    const [{ n }] = await db.select({ n: count() }).from(tedavi).where(and(eq(tedavi.site, site), eq(tedavi.kategoriId, kategoriId)));
    yeniId = (await db.insert(tedavi).values({ ...veri, site, sira: n }).$returningId())[0].id;
  }
  yenile(site);
  return { ok: true, id: yeniId! };
}

/**
 * Canlı önizleme: kaydedilmemiş formu sayfa verisine çevirir; doğrulama hataları önizlemeyi durdurmaz, hiçbir şey yazılmaz.
 * Kategori adı ve kardeşler o sitenin kaydından okunur.
 */
export async function tedaviTaslakVeri(siteAdi: string, form: FormData): Promise<TedaviSayfa> {
  const { site } = await requireSite(siteAdi);
  const o = okuyucu(form);
  const ad = o.al("ad").slice(0, 160) || "Tedavi adı";
  const slug = slugify(o.al("slug") || ad).slice(0, 160);
  const kategoriId = o.id(o.al("kategoriId"));
  const kapak = o.al("kapak").slice(0, 500);
  const [kat] = kategoriId
    ? await db.select({ ad: tedaviKategori.ad }).from(tedaviKategori).where(and(eq(tedaviKategori.id, kategoriId), eq(tedaviKategori.site, site)))
    : [];
  const kardesler = kat
    ? await db.select({ ad: tedavi.ad, slug: tedavi.slug, detay: tedavi.detayYayinda }).from(tedavi)
        .where(and(eq(tedavi.site, site), eq(tedavi.kategoriId, kategoriId), eq(tedavi.yayinda, true), ne(tedavi.slug, slug)))
        .orderBy(asc(tedavi.sira), asc(tedavi.id))
    : [];
  return {
    tedavi: {
      ad,
      slug,
      kapak: kapak && guvenliUrl(kapak) ? kapak : null,
      kisaAciklama: o.al("kisaAciklama") || null,
      seoBaslik: null,
      seoAciklama: null,
      detay: detayCoz(o, form),
    },
    kategori: { ad: kat?.ad ?? "Kategori" },
    kardesler,
  };
}

export async function tedaviSil(siteAdi: string, id: number): Promise<IslemSonuc> {
  const { site } = await requireSite(siteAdi);
  if (!idGecerli(id)) return { ok: false, hata: "Tedavi bulunamadı." };
  const [r] = await db.delete(tedavi).where(and(eq(tedavi.id, id), eq(tedavi.site, site)));
  if (!r.affectedRows) return { ok: false, hata: "Tedavi bulunamadı." };
  yenile(site);
  return { ok: true };
}

/** Kategori formu: ad, açıklama, renk, geniş kart, sayaç birimi. Çizim (cizim) panelden değişmez; korunur. */
export async function kategoriKaydet(siteAdi: string, id: number | null, form: FormData): Promise<KayitSonuc> {
  const { site } = await requireSite(siteAdi);
  return dbYaz("kategoriKaydet", () => kategoriYaz(site, id, form));
}

async function kategoriYaz(site: PanelSite, id: number | null, form: FormData): Promise<KayitSonuc> {
  if (id !== null && (!idGecerli(id) || !(await db.select({ id: tedaviKategori.id }).from(tedaviKategori).where(and(eq(tedaviKategori.id, id), eq(tedaviKategori.site, site)))).length)) {
    return { ok: false, hatalar: { form: "Kategori bulunamadı." } };
  }
  const { hatalar, al, onay } = okuyucu(form);
  const ad = al("ad", 160);
  if (!ad) hatalar.ad = BOS;
  const renk = al("renk");
  if (!(RENKLER as readonly string[]).includes(renk)) hatalar.renk = "Bir renk seçin.";
  const veri = { ad, aciklama: al("aciklama") || null, renk: renk as (typeof RENKLER)[number], genis: onay("genis"), birim: al("birim", 40) || null };
  if (Object.keys(hatalar).length) return { ok: false, hatalar };

  let yeniId = id;
  if (id) await db.update(tedaviKategori).set(veri).where(and(eq(tedaviKategori.id, id), eq(tedaviKategori.site, site)));
  else {
    const [{ n }] = await db.select({ n: count() }).from(tedaviKategori).where(eq(tedaviKategori.site, site));
    yeniId = (await db.insert(tedaviKategori).values({ ...veri, site, sira: n }).$returningId())[0].id;
  }
  yenile(site);
  return { ok: true, id: yeniId! };
}

export async function kategoriSil(siteAdi: string, id: number): Promise<IslemSonuc> {
  const { site } = await requireSite(siteAdi);
  const kosul = and(eq(tedaviKategori.id, id), eq(tedaviKategori.site, site));
  if (!idGecerli(id) || !(await db.select({ id: tedaviKategori.id }).from(tedaviKategori).where(kosul)).length) return { ok: false, hata: "Kategori bulunamadı." };
  const [{ n }] = await db.select({ n: count() }).from(tedavi).where(eq(tedavi.kategoriId, id));
  if (n) return { ok: false, hata: "Önce bu kategorideki tedavileri taşıyın ya da silin." };
  await db.delete(tedaviKategori).where(kosul); // FK RESTRICT: arada tedavi eklenirse silme hata verir, veri kaybolmaz
  yenile(site);
  return { ok: true };
}
