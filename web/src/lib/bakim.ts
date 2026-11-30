import { eq } from "drizzle-orm";
import { db } from "@/db";
import { siteAyar } from "@/db/schema";
import type { SiteKey } from "@/lib/site";

const SURE_MS = 30_000;
// ponytail: süreç içi önbellek; üç ayrı yüklemede (site başına süreç) panel değişikliği en geç 30 sn gecikir
const onbellek = new Map<SiteKey, { deger: boolean; zaman: number }>();

/** Site bakımda mı; site_ayar kaydı yoksa bakımda sayılır (Scarlet, Plan 3'e kadar). */
export async function bakimdaMi(site: SiteKey): Promise<boolean> {
  const k = onbellek.get(site);
  if (k && Date.now() - k.zaman < SURE_MS) return k.deger;
  let r;
  try {
    [r] = await db.select({ veri: siteAyar.veri }).from(siteAyar).where(eq(siteAyar.site, site));
  } catch {
    console.error("bakimdaMi: site_ayar okunamadı"); // hata nesnesi bilerek yazılmaz (bağlantı bilgisi sızmasın)
    return k?.deger ?? true; // süresi geçmiş olsa da son bilinen değer, yoksa bakım; hata önbelleğe alınmaz
  }
  const deger = r ? r.veri.bakim : true;
  onbellek.set(site, { deger, zaman: Date.now() });
  return deger;
}

/** Süreç içi bakım önbelleğini boşaltır: ayar kaydından sonra (bakım anahtarı bu süreçte hemen geçerli olsun) ve testlerde. */
export const bakimOnbellekTemizle = () => onbellek.clear();

const MUAF = new Set(["/kvkk", "/acik-riza", "/gizlilik", "/cerez-politikasi", "/bakim", "/robots.txt", "/panel", "/api/temizlik"]);

/** Bakımda da açık kalan yollar: politika sayfaları, panel ve altı (panelin görsel yükleme ucu dahil), temizlik ucu, bakım sayfası, robots.txt. */
export const bakimMuaf = (yol: string): boolean => MUAF.has(yol) || yol.startsWith("/panel/") || yol.startsWith("/api/panel/");
