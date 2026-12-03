"use server";

import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { medya } from "@/db/schema";
import { medyaSil, medyaUrl } from "@/lib/medya";
import { dbHatasi } from "@/lib/panel/dbHata";
import { yenile } from "@/lib/panel/yenile";
import { requireSite } from "@/lib/panel/yetki";

export type MedyaOge = { id: number; url: string; ad: string; alt: string | null; genislik: number | null; yukseklik: number | null; tarih: string };
type Sonuc = { ok: true } | { ok: false; hata: string };

export async function medyaListe(siteAdi: string): Promise<MedyaOge[]> {
  const { site } = await requireSite(siteAdi);
  const l = await db.select().from(medya).where(eq(medya.site, site)).orderBy(desc(medya.olusturma), desc(medya.id));
  return l.map((m) => ({ id: m.id, url: medyaUrl(m.dosya), ad: m.ad, alt: m.alt, genislik: m.genislik, yukseklik: m.yukseklik, tarih: m.olusturma.toISOString() }));
}

export async function medyaAltKaydet(siteAdi: string, id: number, alt: string): Promise<Sonuc> {
  const { site } = await requireSite(siteAdi);
  const deger = String(alt).trim().slice(0, 300);
  const [r] = await db
    .update(medya)
    .set({ alt: deger || null })
    .where(and(eq(medya.id, Number(id)), eq(medya.site, site)))
    .catch((e) => dbHatasi(e, "medyaAltKaydet"));
  if (!r.affectedRows) return { ok: false, hata: "Görsel bulunamadı." };
  yenile(site);
  return { ok: true };
}

export async function medyaKaldir(siteAdi: string, id: number): Promise<Sonuc> {
  const { site } = await requireSite(siteAdi);
  const r = await medyaSil(site, Number(id));
  if (r.ok) yenile(site);
  return r;
}
