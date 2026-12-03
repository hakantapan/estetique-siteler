"use server";

import { and, asc, count, eq, ne } from "drizzle-orm";
import { db } from "@/db";
import { konu, sss } from "@/db/schema";
import { temizSssHtml } from "@/lib/panel/temizle";
import { yenile } from "@/lib/panel/yenile";
import { dbYaz } from "@/lib/panel/dbHata";
import { requireSite, type PanelSite } from "@/lib/panel/yetki";
import type { IslemSonuc, KayitSonuc } from "../tedaviler/actions";

const BOS = "Bu alan boş bırakılamaz.";
const SORU_MAKS = 500; // sütun varchar(500)
const CEVAP_MAKS = 5000; // sütun text (64 KB); temizlemede "&" → "&amp;" gibi uzamalara pay bırakır

// sss ve konu aynı sütunlara sahip; SSS cevabı HTML (temizlenir), konu cevabı düz metin (sayfada kaçırılarak çizilir)
const TABLO = {
  sss: { t: sss, yok: "Soru bulunamadı.", temizle: temizSssHtml },
  konu: { t: konu as unknown as typeof sss, yok: "Konu bulunamadı.", temizle: (m: string) => m },
};

const idGecerli = (id: unknown): id is number => Number.isSafeInteger(id) && (id as number) > 0;

/** Site, istemci alanından değil bağlı parametreden alınır ve yetkisi denetlenir; id başka sitenin kaydıysa "bulunamadı". */
async function kaydet(tablo: keyof typeof TABLO, siteAdi: string, id: number | null, form: FormData): Promise<KayitSonuc> {
  const { site } = await requireSite(siteAdi);
  return dbYaz(`${tablo}Kaydet`, () => yaz(tablo, site, id, form));
}

async function yaz(tablo: keyof typeof TABLO, site: PanelSite, id: number | null, form: FormData): Promise<KayitSonuc> {
  const { t, yok, temizle } = TABLO[tablo];
  if (id !== null && (!idGecerli(id) || !(await db.select({ id: t.id }).from(t).where(and(eq(t.id, id), eq(t.site, site)))).length)) {
    return { ok: false, hatalar: { form: yok } };
  }
  const al = (k: string) => String(form.get(k) ?? "").trim();
  const hatalar: Record<string, string> = {};

  const soru = al("soru");
  if (!soru) hatalar.soru = BOS;
  else if (soru.length > SORU_MAKS) hatalar.soru = `En fazla ${SORU_MAKS} karakter.`;
  // sayfa soruyu React anahtarı olarak kullanır; aynı soru iki kez olamaz
  else if ((await db.select({ id: t.id }).from(t).where(and(eq(t.site, site), eq(t.soru, soru), id ? ne(t.id, id) : undefined))).length) hatalar.soru = "Bu soru zaten var.";

  const ham = al("cevap");
  const cevap = temizle(ham).trim();
  if (ham.length > CEVAP_MAKS) hatalar.cevap = `En fazla ${CEVAP_MAKS} karakter.`;
  else if (!cevap) hatalar.cevap = BOS; // temizlenince boşalan cevap (yalnız izinsiz etiket) da boş sayılır
  if (Object.keys(hatalar).length) return { ok: false, hatalar };

  let yeniId = id;
  if (id) await db.update(t).set({ soru, cevap }).where(and(eq(t.id, id), eq(t.site, site)));
  else {
    const [{ n }] = await db.select({ n: count() }).from(t).where(eq(t.site, site)); // listenin sonuna
    yeniId = (await db.insert(t).values({ site, soru, cevap, sira: n }).$returningId())[0].id;
  }
  yenile(site);
  return { ok: true, id: yeniId! };
}

/**
 * Canlı önizleme: sitenin listesinde düzenlenen kaydı (id yoksa sona eklenen yeniyi) taslakla değiştirir.
 * Cevap kayıttaki gibi temizlenir; hiçbir şey yazılmaz.
 */
export async function soruTaslakVeri(siteAdi: string, tablo: "sss" | "konu", form: FormData): Promise<{ soru: string; cevap: string }[]> {
  const { site } = await requireSite(siteAdi);
  const { t, temizle } = TABLO[tablo === "konu" ? "konu" : "sss"];
  const liste = await db.select({ id: t.id, soru: t.soru, cevap: t.cevap }).from(t).where(eq(t.site, site)).orderBy(asc(t.sira), asc(t.id));
  const al = (k: string, maks: number) => String(form.get(k) ?? "").trim().slice(0, maks);
  const id = Number(al("_id", 9)) || 0;
  const taslak = { id, soru: al("soru", SORU_MAKS) || "Soru", cevap: temizle(al("cevap", CEVAP_MAKS)).trim() };
  const i = liste.findIndex((x) => x.id === id);
  if (i >= 0) liste[i] = taslak;
  else liste.push(taslak);
  // sayfa soruyu anahtar olarak kullanır: taslak başka soruyla aynıysa öbürü önizlemede gizlenir
  return liste.filter((x, j) => liste.findIndex((y) => y.soru === x.soru) === j).map(({ soru, cevap }) => ({ soru, cevap }));
}

async function sil(tablo: keyof typeof TABLO, siteAdi: string, id: number): Promise<IslemSonuc> {
  const { site } = await requireSite(siteAdi);
  const { t, yok } = TABLO[tablo];
  if (!idGecerli(id)) return { ok: false, hata: yok };
  const [r] = await db.delete(t).where(and(eq(t.id, id), eq(t.site, site)));
  if (!r.affectedRows) return { ok: false, hata: yok };
  yenile(site);
  return { ok: true };
}

export async function sssKaydet(siteAdi: string, id: number | null, form: FormData): Promise<KayitSonuc> {
  return kaydet("sss", siteAdi, id, form);
}
export async function sssSil(siteAdi: string, id: number): Promise<IslemSonuc> {
  return sil("sss", siteAdi, id);
}
export async function konuKaydet(siteAdi: string, id: number | null, form: FormData): Promise<KayitSonuc> {
  return kaydet("konu", siteAdi, id, form);
}
export async function konuSil(siteAdi: string, id: number): Promise<IslemSonuc> {
  return sil("konu", siteAdi, id);
}
