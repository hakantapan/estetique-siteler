import { createHash, timingSafeEqual } from "node:crypto";
import { lt, lte, sql } from "drizzle-orm";
import { db } from "@/db";
import { girisDeneme, oturum } from "@/db/schema";
import { PANEL_SITELERI } from "@/lib/panel/yetki";
import { eskiTalepleriSil } from "@/lib/talep-saklama";

// özetler aynı uzunlukta: timingSafeEqual uzunluk farkında atmaz, uzunluk da sızmaz
const ozet = (s: string) => createHash("sha256").update(s).digest();

/**
 * Zamanlanmış temizlik (Hostinger cron: `curl -X POST -H "Authorization: Bearer $TEMIZLIK_ANAHTARI" https://<alan-adı>/api/temizlik`).
 * Saklama süresi geçen talepler, süresi geçmiş oturumlar ve 1 günden eski giriş denemeleri silinir. Veritabanı üç sitede ortak: tek alan adı yeter.
 */
export async function POST(req: Request) {
  const anahtar = process.env.TEMIZLIK_ANAHTARI;
  if (!anahtar || !timingSafeEqual(ozet(req.headers.get("authorization") ?? ""), ozet(`Bearer ${anahtar}`))) {
    return Response.json({ ok: false }, { status: 401 });
  }
  let talep = 0;
  for (const site of PANEL_SITELERI) talep += await eskiTalepleriSil(site);
  const [o] = await db.delete(oturum).where(lte(oturum.bitis, sql`now()`));
  const [d] = await db.delete(girisDeneme).where(lt(girisDeneme.zaman, sql`now() - interval 1 day`));
  return Response.json({ ok: true, talep, oturum: o.affectedRows, deneme: d.affectedRows });
}
