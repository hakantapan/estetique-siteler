import { and, eq, lt, sql } from "drizzle-orm";
import { db } from "@/db";
import { formTalep, siteAyar } from "@/db/schema";
import type { PanelSite } from "@/lib/panel/yetki";

/**
 * Sitenin `talepSaklamaAy` ayından eski taleplerini siler; silinen sayısını döner.
 * ponytail: zamanlanmış iş yok; /api/talep kaydından sonra ve talepler listesi açılınca çağrılır.
 * Trafiksiz sitede silme gecikir; gerekirse Hostinger cron'u bu işlevi çağıran bir uç noktaya bağlanır.
 */
export async function eskiTalepleriSil(site: PanelSite): Promise<number> {
  const [r] = await db.select({ veri: siteAyar.veri }).from(siteAyar).where(eq(siteAyar.site, site));
  const ay = r?.veri.talepSaklamaAy;
  if (!Number.isSafeInteger(ay) || ay! < 1) return 0; // ayar yoksa/bozuksa hiçbir şey silinmez
  const [s] = await db.delete(formTalep).where(and(eq(formTalep.site, site), lt(formTalep.olusturma, sql`now() - interval ${ay} month`)));
  return s.affectedRows;
}
