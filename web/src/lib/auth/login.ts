import { and, count, eq, gt, sql } from "drizzle-orm";
import { db } from "@/db";
import { girisDeneme, kullanici } from "@/db/schema";
import { sinirSayaci } from "@/lib/sinir";
import { hashPassword, verifyPassword } from "./password";
import { createSession } from "./session";

const KILIT_DENEME = 5;
const KILIT_DK = 15;
// rastgele e-postalarla e-posta kilidini atlayıp scrypt'i (~128 MB, ~0,3 sn) yorma: IP başına 15 dakikada 20 deneme
const ipSiniriAsildi = sinirSayaci(KILIT_DK * 60 * 1000, 20);

// olmayan kullanıcıda da scrypt çalışsın; yanıt süresi hesabın varlığını ele vermesin.
// Modül yüklenirken üretilir: ilk istekte üretmek o isteği uzatır, zamanlama farkı doğardı.
const sahteOzet = hashPassword("sahte");

/** `ip`: istemci IP'si (lib/sinir istemciIp); IP sınırı veritabanından ve scrypt'ten önce denetlenir. */
export async function login(
  eposta: string,
  parola: string,
  ip: string,
): Promise<{ ok: true; oturumId: string } | { ok: false; hata: "gecersiz" | "kilitli" }> {
  if (ipSiniriAsildi(ip)) return { ok: false, hata: "kilitli" };
  eposta = eposta.trim().toLowerCase(); // utf8mb4_turkish_ci 'I' ile 'i'yi ayırır

  const [{ n }] = await db
    .select({ n: count() })
    .from(girisDeneme)
    .where(and(eq(girisDeneme.eposta, eposta), gt(girisDeneme.zaman, sql`now() - interval ${KILIT_DK} minute`)));
  // ponytail: kilitliyken deneme yazılmaz; kilit son hatadan 15 dk sonra kendiliğinden açılır
  if (n >= KILIT_DENEME) return { ok: false, hata: "kilitli" };

  const [k] = await db
    .select({ id: kullanici.id, parolaHash: kullanici.parolaHash })
    .from(kullanici)
    .where(eq(kullanici.eposta, eposta));
  const dogru = await verifyPassword(parola, k?.parolaHash ?? (await sahteOzet));
  if (!k || !dogru) {
    await db.insert(girisDeneme).values({ eposta });
    return { ok: false, hata: "gecersiz" };
  }

  await db.delete(girisDeneme).where(eq(girisDeneme.eposta, eposta));
  return { ok: true, oturumId: await createSession(k.id) };
}
