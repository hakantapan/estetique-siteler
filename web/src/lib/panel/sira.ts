"use server";

import { sql } from "drizzle-orm";
import { db } from "@/db";
import { yenile } from "./yenile";
import { requireSite } from "./yetki";

export type SiraTablo = "tedavi" | "tedavi_kategori" | "sss" | "konu" | "video";
const TABLOLAR: readonly string[] = ["tedavi", "tedavi_kategori", "sss", "konu", "video"] satisfies SiraTablo[];

/**
 * Sürükle-sırala sonucunu yazar: sira = dizideki konum. Yalnız o sitenin kayıtları; dizide başka sitenin ya da
 * olmayan bir kaydın id'si varsa (ya da id yineleniyorsa, ya da 500'den fazlaysa) hiçbir şey değişmez.
 */
export async function siraKaydet(siteAdi: string, tablo: SiraTablo, idler: number[]): Promise<{ ok: true } | { ok: false; hata: string }> {
  const { site } = await requireSite(siteAdi);
  const red = { ok: false as const, hata: "Sıralama kaydedilemedi; sayfayı yenileyin." };
  if (!TABLOLAR.includes(tablo) || !Array.isArray(idler) || !idler.length || idler.length > 500 || !idler.every((x) => Number.isSafeInteger(x) && x > 0)) return red;
  if (new Set(idler).size !== idler.length) return red;
  const t = sql.identifier(tablo); // yukarıdaki listeden; istemci metni sorguya girmez
  const tamam = await db.transaction(async (tx) => {
    const [[{ n }]] = (await tx.execute(
      sql`select count(*) as n from ${t} where site = ${site} and id in (${sql.join(idler.map((x) => sql`${x}`), sql`, `)}) for update`,
    )) as unknown as [{ n: number }[]];
    if (Number(n) !== idler.length) return false;
    for (const [i, id] of idler.entries()) await tx.execute(sql`update ${t} set sira = ${i} where id = ${id} and site = ${site}`);
    return true;
  });
  if (!tamam) return red;
  yenile(site);
  return { ok: true };
}
