"use server";

import { eq } from "drizzle-orm";
import { db } from "@/db";
import { siteAyar, type SiteAyar } from "@/db/schema";
import { bakimOnbellekTemizle } from "@/lib/bakim";
import { dbYaz } from "@/lib/panel/dbHata";
import { epostaGecerli, guvenliUrl } from "@/lib/panel/dogrula";
import { yenile } from "@/lib/panel/yenile";
import { requireSite, type PanelSite } from "@/lib/panel/yetki";

export type AyarSonuc = { ok: true } | { ok: false; hatalar: Record<string, string> };

const BOS = "Bu alan boş bırakılamaz.";
const URL_HATA = "Geçerli bir bağlantı girin (https://…).";
const EPOSTA_HATA = "Geçerli bir e-posta girin.";

/**
 * Form alanlarını (adlar SiteAyar yolunu izler: "sosyal.tiktok", "oneCikan.0.hedef", "metin.slogan.1") SiteAyar'a çevirir.
 * Hata anahtarı alan adıdır.
 */
function ayarCoz(form: FormData, mevcut: SiteAyar): { veri: SiteAyar; hatalar: Record<string, string> } {
  const hatalar: Record<string, string> = {};
  const ham = (k: string) => String(form.get(k) ?? "");
  const al = (k: string) => ham(k).trim();
  const onay = (k: string) => form.get(k) === "on"; // işaretsiz onay kutusu hiç gönderilmez
  const url = (k: string) => {
    const v = al(k);
    if (!guvenliUrl(v)) hatalar[k] = URL_HATA;
    return v;
  };
  // "<liste>.<i>.<alan>" satırlarının i'leri; tarayıcıda satır silinince ardışık olmayabilir
  const satirNo = (liste: string) =>
    [...new Set([...form.keys()].filter((k) => k.startsWith(`${liste}.`)).map((k) => k.split(".")[1]))]
      .filter((n) => /^\d+$/.test(n))
      .map(Number)
      .sort((a, b) => a - b);

  const zorunlu = (k: string) => {
    const v = al(k);
    if (!v) hatalar[k] = BOS;
    return v;
  };
  const eposta = (k: string, gerekli: boolean) => {
    const v = gerekli ? zorunlu(k) : al(k);
    if (v && !epostaGecerli(v)) hatalar[k] = EPOSTA_HATA;
    return v;
  };
  const footerUyari = zorunlu("footerUyari");

  const gorulen = new Set<string>();
  const footerHizmetler = satirNo("footerHizmetler").map((n) => {
    const p = `footerHizmetler.${n}`;
    const slug = al(`${p}.slug`);
    const etiket = al(`${p}.etiket`);
    const kucuk = etiket.toLocaleLowerCase("tr"); // yinelenme büyük/küçük harfe bakmaz (Footer anahtarı etikettir)
    if (!slug && !etiket) hatalar[`${p}.etiket`] = "Etiket ya da tedavi adresi (slug) girin.";
    else if (gorulen.has(kucuk)) hatalar[`${p}.etiket`] = "Bu etiket listede zaten var.";
    if (etiket) gorulen.add(kucuk);
    return { slug, etiket, populer: onay(`${p}.populer`) };
  });

  const oneCikan = satirNo("oneCikan").map((n) => {
    const p = `oneCikan.${n}`;
    return { no: al(`${p}.no`), baslik: al(`${p}.baslik`), alt: al(`${p}.alt`), hedef: url(`${p}.hedef`) };
  });

  const bildirimEpostalari = al("bildirimEpostalari").split(",").map((e) => e.trim()).filter(Boolean);
  const bozuk = bildirimEpostalari.filter((e) => !epostaGecerli(e));
  if (bozuk.length) hatalar.bildirimEpostalari = `Geçerli bir e-posta adresi değil: ${bozuk.join(", ")}`;

  const ay = al("talepSaklamaAy");
  const talepSaklamaAy = /^\d{1,2}$/.test(ay) ? Number(ay) : 0;
  if (talepSaklamaAy < 1 || talepSaklamaAy > 60) hatalar.talepSaklamaAy = "1 ile 60 arasında bir tam sayı girin.";

  const veri: SiteAyar = {
    ...mevcut,
    ad: zorunlu("ad"),
    unvan: al("unvan"),
    telefon: zorunlu("telefon"),
    whatsapp: al("whatsapp"),
    eposta: eposta("eposta", true),
    adres: al("adres"),
    kurum: al("kurum"),
    randevuUrl: url("randevuUrl"),
    sosyal: { instagram: url("sosyal.instagram"), tiktok: url("sosyal.tiktok"), youtube: url("sosyal.youtube") },
    hero: {
      ust: al("hero.ust"),
      baslik: al("hero.baslik"),
      vurgu: al("hero.vurgu"),
      alt: al("hero.alt"),
      deneyim: { deger: al("hero.deneyim.deger"), etiket: al("hero.deneyim.etiket") },
    },
    oneCikan,
    portre: url("portre"),
    foto: url("foto"),
    footerHizmetler,
    footerUyari,
    kvkk: { sorumlu: al("kvkk.sorumlu"), adres: al("kvkk.adres"), eposta: eposta("kvkk.eposta", false) },
    seo: { baslik: al("seo.baslik"), aciklama: al("seo.aciklama") },
    bakim: onay("bakim"),
    bildirimEpostalari,
    talepSaklamaAy,
    metin: {
      menuOne: { baslik: al("metin.menuOne.baslik"), metin: al("metin.menuOne.metin") },
      hizmetAlt: al("metin.hizmetAlt"),
      birim: { varsayilan: al("metin.birim.varsayilan") },
      hizmetSon: { vurgu: al("metin.hizmetSon.vurgu"), metin: al("metin.hizmetSon.metin"), buton: al("metin.hizmetSon.buton") },
      plan: al("metin.plan"),
      hakkimdaIkinci: {
        href: url("metin.hakkimdaIkinci.href"),
        metin: al("metin.hakkimdaIkinci.metin"),
        ...(onay("metin.hakkimdaIkinci.dis") && { dis: true }),
      },
      slogan: [ham("metin.slogan.0"), ham("metin.slogan.1"), ham("metin.slogan.2")], // baştaki/sondaki boşluklar anlamlı
      footerEk: al("metin.footerEk"),
      talep: al("metin.talep"),
    },
  };
  return { veri, hatalar }; // önizleme hatalı formu da çizer; kayıt hatalar boşsa yazar
}

/** Canlı önizleme: kaydedilmemiş formu site ayarına çevirir; doğrulama hataları önizlemeyi durdurmaz, hiçbir şey yazılmaz. */
export async function ayarTaslakVeri(siteAdi: string, form: FormData): Promise<SiteAyar | null> {
  const { site } = await requireSite(siteAdi);
  const [kayit] = await db.select().from(siteAyar).where(eq(siteAyar.site, site));
  return kayit ? ayarCoz(form, kayit.veri).veri : null;
}

/** Site ayarları formunu kaydeder. Site, istemci alanından değil bağlı parametreden alınır ve yetkisi denetlenir. */
export async function ayarKaydet(siteAdi: string, form: FormData): Promise<AyarSonuc> {
  const { site } = await requireSite(siteAdi);
  return dbYaz("ayarKaydet", () => ayarYaz(site, form));
}

async function ayarYaz(site: PanelSite, form: FormData): Promise<AyarSonuc> {
  const [kayit] = await db.select().from(siteAyar).where(eq(siteAyar.site, site));
  if (!kayit) return { ok: false, hatalar: { form: "Bu site için ayar kaydı yok (scripts/seed.ts çalıştırıldı mı?)." } };
  const r = ayarCoz(form, kayit.veri);
  if (Object.keys(r.hatalar).length) return { ok: false, hatalar: r.hatalar };
  await db.update(siteAyar).set({ veri: r.veri }).where(eq(siteAyar.site, site));
  bakimOnbellekTemizle(); // ponytail: yalnız bu süreç; başka süreçte bakım anahtarı en geç 30 sn sonra geçerli olur
  yenile(site);
  return { ok: true };
}
