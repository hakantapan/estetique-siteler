"use server";

import { and, asc, count, eq, ne } from "drizzle-orm";
import { db } from "@/db";
import { video } from "@/db/schema";
import { guvenliUrl } from "@/lib/panel/dogrula";
import { yenile } from "@/lib/panel/yenile";
import { dbYaz } from "@/lib/panel/dbHata";
import { requireSite, type PanelSite } from "@/lib/panel/yetki";
import type { IslemSonuc, KayitSonuc } from "../tedaviler/actions";

const BOS = "Bu alan boş bırakılamaz.";
const idGecerli = (id: unknown): id is number => Number.isSafeInteger(id) && (id as number) > 0;

// [/hesap]/p|reel|reels|tv/<kod>[/] — profil, keşfet vb. sayfalar gönderi değil
const GONDERI_YOLU = /^\/(?:[\w.]+\/)?(?:p|reel|reels|tv)\/[\w-]+\/?$/;

/** https://www.instagram.com/… (ya da instagram.com) gönderi/reel/tv yolu; kullanıcı adı/port/boşluk/kontrol karakteri yok ("javascript:" ve başka alan adları düşer). */
function instagramMi(v: string): boolean {
  if (!guvenliUrl(v) || /\s/.test(v)) return false;
  try {
    const u = new URL(v);
    return u.protocol === "https:" && (u.host === "instagram.com" || u.host === "www.instagram.com") && !u.username && !u.password && GONDERI_YOLU.test(u.pathname);
  } catch {
    return false;
  }
}

/** Canlı önizleme: sitenin video listesinde düzenleneni (id yoksa sona eklenen yeniyi) taslakla değiştirir; hiçbir şey yazılmaz. */
export async function videoTaslakVeri(siteAdi: string, form: FormData): Promise<{ url: string; baslik: string; kapak: string | null }[]> {
  const { site } = await requireSite(siteAdi);
  const liste = await db.select({ id: video.id, url: video.url, baslik: video.baslik, kapak: video.kapak }).from(video).where(eq(video.site, site)).orderBy(asc(video.sira), asc(video.id));
  const al = (k: string) => String(form.get(k) ?? "").trim().slice(0, 500);
  const id = Number(al("_id")) || 0;
  const url = al("url");
  const kapak = al("kapak");
  const taslak = { id, url: instagramMi(url) ? url : "#taslak", baslik: al("baslik").slice(0, 200) || "Video başlığı", kapak: kapak && guvenliUrl(kapak) ? kapak : null };
  const i = liste.findIndex((x) => x.id === id);
  if (i >= 0) liste[i] = taslak;
  else liste.push(taslak);
  // sayfa bağlantıyı anahtar olarak kullanır: aynı bağlantıdan biri önizlemede gizlenir
  return liste.filter((x, j) => liste.findIndex((y) => y.url === x.url) === j).map(({ url, baslik, kapak }) => ({ url, baslik, kapak }));
}

/** Video formu: Instagram bağlantısı, başlık, kapak (id null → yeni). Site bağlı parametreden alınır ve yetkisi denetlenir. */
export async function videoKaydet(siteAdi: string, id: number | null, form: FormData): Promise<KayitSonuc> {
  const { site } = await requireSite(siteAdi);
  return dbYaz("videoKaydet", () => videoYaz(site, id, form));
}

async function videoYaz(site: PanelSite, id: number | null, form: FormData): Promise<KayitSonuc> {
  if (id !== null && (!idGecerli(id) || !(await db.select({ id: video.id }).from(video).where(and(eq(video.id, id), eq(video.site, site)))).length)) {
    return { ok: false, hatalar: { form: "Video bulunamadı." } };
  }
  const al = (k: string) => String(form.get(k) ?? "").trim();
  const hatalar: Record<string, string> = {};

  const url = al("url");
  if (url.length > 500 || !instagramMi(url)) hatalar.url = "Instagram gönderi bağlantısı girin.";
  // sayfa bağlantıyı React anahtarı olarak kullanır; aynı bağlantı iki kez olamaz
  else if ((await db.select({ id: video.id }).from(video).where(and(eq(video.site, site), eq(video.url, url), id ? ne(video.id, id) : undefined))).length) hatalar.url = "Bu bağlantı zaten ekli.";
  const baslik = al("baslik");
  if (!baslik) hatalar.baslik = BOS;
  else if (baslik.length > 200) hatalar.baslik = "En fazla 200 karakter.";
  const kapak = al("kapak");
  if (kapak.length > 500) hatalar.kapak = "En fazla 500 karakter.";
  else if (!guvenliUrl(kapak)) hatalar.kapak = "Geçerli bir bağlantı girin (https://…).";
  if (Object.keys(hatalar).length) return { ok: false, hatalar };

  const veri = { url, baslik, kapak: kapak || null };
  let yeniId = id;
  if (id) await db.update(video).set(veri).where(and(eq(video.id, id), eq(video.site, site)));
  else {
    const [{ n }] = await db.select({ n: count() }).from(video).where(eq(video.site, site)); // listenin sonuna
    yeniId = (await db.insert(video).values({ ...veri, site, sira: n }).$returningId())[0].id;
  }
  yenile(site);
  return { ok: true, id: yeniId! };
}

export async function videoSil(siteAdi: string, id: number): Promise<IslemSonuc> {
  const { site } = await requireSite(siteAdi);
  if (!idGecerli(id)) return { ok: false, hata: "Video bulunamadı." };
  const [r] = await db.delete(video).where(and(eq(video.id, id), eq(video.site, site)));
  if (!r.affectedRows) return { ok: false, hata: "Video bulunamadı." };
  yenile(site);
  return { ok: true };
}
