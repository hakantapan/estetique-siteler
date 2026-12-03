"use server";

import { eq } from "drizzle-orm";
import { db } from "@/db";
import { ozgecmis, type OzgecmisVeri } from "@/db/schema";
import { guvenliUrl, satirNolari } from "@/lib/panel/dogrula";
import { temizBio } from "@/lib/panel/temizle";
import { yenile } from "@/lib/panel/yenile";
import { dbYaz } from "@/lib/panel/dbHata";
import { requireSite, type PanelSite } from "@/lib/panel/yetki";

export type HakkimdaSonuc = { ok: true } | { ok: false; hatalar: Record<string, string> };

const BOS = "Bu alan boş bırakılamaz.";
const TEKRAR = "Bu kayıt listede zaten var."; // sayfa bu değerleri React anahtarı olarak kullanır
const URL_HATA = "Geçerli bir bağlantı girin (https://…).";
// Özgeçmiş JSON kolonunda tutulur (alan başına sütun sınırı yok); makul uzunlukta kalsın diye alan başına sınır
const KISA = 200;
const UZUN = 2000;
const BIO = 5000;
const SEO_ACIKLAMA = 400;
const URL_MAKS = 500;

/**
 * Form alanlarını (adlar OzgecmisVeri yolunu izler; sayfa alanları "sayfa." önekli: "egitim.0.yil", "sayfa.deneyim.1.rol") OzgecmisVeri'ye çevirir.
 * Hata anahtarı alan adıdır. Formun göstermediği alanlar kayıttan olduğu gibi korunur; kayıtta `sayfa` yoksa oluşturulmaz.
 */
function hakkimdaCoz(form: FormData, mevcut: OzgecmisVeri): { veri: OzgecmisVeri; hatalar: Record<string, string> } {
  const hatalar: Record<string, string> = {};
  // tarayıcı textarea'yı CRLF gönderir; \n olarak saklanır
  const al = (k: string, maks = KISA) => {
    const v = String(form.get(k) ?? "").replace(/\r\n?/g, "\n").trim();
    if (v.length > maks) hatalar[k] = `En fazla ${maks} karakter.`;
    return v;
  };
  const onay = (k: string) => form.get(k) === "on"; // işaretsiz onay kutusu hiç gönderilmez

  /** "<liste>.<n>" düz metin satırları: boşlar atılır, yinelenenler hata. */
  const metinler = (liste: string): string[] => {
    const gorulen = new Set<string>();
    return satirNolari(form, liste).flatMap((n) => {
      const k = `${liste}.${n}`;
      const v = al(k);
      if (!v) return [];
      if (gorulen.has(v)) hatalar[k] = TEKRAR;
      gorulen.add(v);
      return [v];
    });
  };
  /**
   * "<liste>.<n>.<alan>" satırları: tüm alanları boş satır atılır (onay kutusu sayılmaz); `zorunlu` alanlar dolu olmalı;
   * `anahtar` verilirse aynı anahtarlı ikinci satır ilk zorunlu alanında hata alır.
   */
  const kayitlar = <T extends Record<string, string | boolean>>(
    liste: string,
    zorunlu: (keyof T & string)[],
    oku: (p: string) => T,
    anahtar?: (x: T) => string,
  ): T[] => {
    const gorulen = new Set<string>();
    return satirNolari(form, liste).flatMap((n) => {
      const p = `${liste}.${n}`;
      const x = oku(p);
      if (Object.values(x).every((v) => v === "" || v === false)) return [];
      for (const z of zorunlu) if (!x[z]) hatalar[`${p}.${z}`] = BOS;
      if (anahtar && zorunlu.every((z) => x[z])) {
        const k = anahtar(x);
        if (gorulen.has(k)) hatalar[`${p}.${zorunlu[0]}`] = TEKRAR;
        gorulen.add(k);
      }
      return [x];
    });
  };
  const donem = (liste: string) =>
    kayitlar(liste, ["baslik"], (p) => ({ yil: al(`${p}.yil`), baslik: al(`${p}.baslik`), guncel: onay(`${p}.guncel`) }), (x) => x.yil + x.baslik);

  const veri: OzgecmisVeri = {
    ...mevcut,
    tanitim: al("tanitim", UZUN),
    egitim: donem("egitim"),
    calisma: donem("calisma"),
    diller: metinler("diller"),
    sertifikalar: metinler("sertifikalar"),
  };

  if (mevcut.sayfa) {
    const bioHam = al("sayfa.bio", BIO);
    const baslik = al("sayfa.baslik");
    if (!baslik) hatalar["sayfa.baslik"] = BOS;
    veri.sayfa = {
      ...mevcut.sayfa,
      ust: al("sayfa.ust"),
      baslik,
      vurgu: al("sayfa.vurgu"),
      lead: al("sayfa.lead", UZUN),
      rozet: al("sayfa.rozet"),
      rol: al("sayfa.rol"),
      bilgiler: kayitlar("sayfa.bilgiler", ["etiket", "deger"], (p) => ({ etiket: al(`${p}.etiket`), deger: al(`${p}.deger`) }), (x) => x.etiket),
      bio: temizBio(bioHam).trim(), // sayfa bio'yu HTML olarak çizer
      egitim: kayitlar(
        "sayfa.egitim",
        ["baslik"],
        (p) => ({ baslik: al(`${p}.baslik`), alt: al(`${p}.alt`), etiket: al(`${p}.etiket`) }),
        (x) => x.baslik + x.etiket,
      ),
      deneyim: kayitlar("sayfa.deneyim", ["rol"], (p) => ({ rol: al(`${p}.rol`), yer: al(`${p}.yer`), yil: al(`${p}.yil`), guncel: onay(`${p}.guncel`) })),
      ilgi: { baslik: al("sayfa.ilgi.baslik"), liste: metinler("sayfa.ilgi.liste") },
      sertifikalar: kayitlar("sayfa.sertifikalar", ["ad"], (p) => ({ ad: al(`${p}.ad`), yil: al(`${p}.yil`) }), (x) => x.ad),
      yayinlar: kayitlar(
        "sayfa.yayinlar",
        ["baslik"],
        (p) => {
          const url = al(`${p}.url`, URL_MAKS);
          if (!guvenliUrl(url)) hatalar[`${p}.url`] = URL_HATA;
          return { baslik: al(`${p}.baslik`), kunye: al(`${p}.kunye`), url };
        },
        (x) => x.url || x.baslik,
      ),
      diller: metinler("sayfa.diller"),
      eposta: onay("sayfa.eposta"),
      seo: { baslik: al("sayfa.seo.baslik"), aciklama: al("sayfa.seo.aciklama", SEO_ACIKLAMA) },
      cta: al("sayfa.cta", UZUN),
    };
  }
  return { veri, hatalar }; // önizleme hatalı formu da çizer; kayıt hatalar boşsa yazar
}

/** Canlı önizleme: kaydedilmemiş formu özgeçmiş verisine çevirir; doğrulama hataları önizlemeyi durdurmaz, hiçbir şey yazılmaz. */
export async function hakkimdaTaslakVeri(siteAdi: string, form: FormData): Promise<OzgecmisVeri | null> {
  const { site } = await requireSite(siteAdi);
  const [kayit] = await db.select().from(ozgecmis).where(eq(ozgecmis.site, site));
  return kayit ? hakkimdaCoz(form, kayit.veri).veri : null;
}

/** Hakkımda formunu kaydeder (ana sayfa bölümü + /hakkimda sayfası). Site, istemci alanından değil bağlı parametreden alınır ve yetkisi denetlenir. */
export async function hakkimdaKaydet(siteAdi: string, form: FormData): Promise<HakkimdaSonuc> {
  const { site } = await requireSite(siteAdi);
  return dbYaz("hakkimdaKaydet", () => hakkimdaYaz(site, form));
}

async function hakkimdaYaz(site: PanelSite, form: FormData): Promise<HakkimdaSonuc> {
  const [kayit] = await db.select().from(ozgecmis).where(eq(ozgecmis.site, site));
  if (!kayit) return { ok: false, hatalar: { form: "Bu site için özgeçmiş kaydı yok (scripts/seed.ts çalıştırıldı mı?)." } };
  const r = hakkimdaCoz(form, kayit.veri);
  if (Object.keys(r.hatalar).length) return { ok: false, hatalar: r.hatalar };
  await db.update(ozgecmis).set({ veri: r.veri }).where(eq(ozgecmis.site, site));
  yenile(site);
  return { ok: true };
}
