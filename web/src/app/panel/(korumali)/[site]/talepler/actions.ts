"use server";

import { and, eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { formTalep } from "@/db/schema";
import { requireSite } from "@/lib/panel/yetki";
import type { IslemSonuc } from "../tedaviler/actions";

// Talepler site içeriği değil: yenile(site) (site önbelleği) gerekmez.
const idGecerli = (id: unknown): id is number => Number.isSafeInteger(id) && (id as number) > 0;

/**
 * Form eylemi olarak bağlanır (`talepOkundu.bind(null, site, id, !okundu)`); başka sitenin talebi sessizce değişmez.
 * `listeye`: detay sayfasından çağrılır; detay açılınca okundu yaptığı için tazelemek yerine listeye döner (adres sunucuda kurulur).
 */
export async function talepOkundu(siteAdi: string, id: number, okundu: boolean, listeye = false): Promise<void> {
  const { site } = await requireSite(siteAdi);
  if (!idGecerli(id)) return;
  await db.update(formTalep).set({ okundu: okundu === true }).where(and(eq(formTalep.id, id), eq(formTalep.site, site)));
  if (listeye === true) redirect(`/panel/${site}/talepler`);
  refresh();
}

export async function talepSil(siteAdi: string, id: number): Promise<IslemSonuc> {
  const { site } = await requireSite(siteAdi);
  const yok = { ok: false as const, hata: "Talep bulunamadı." };
  if (!idGecerli(id)) return yok;
  const [r] = await db.delete(formTalep).where(and(eq(formTalep.id, id), eq(formTalep.site, site)));
  return r.affectedRows ? { ok: true } : yok;
}
