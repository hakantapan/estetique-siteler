// Kullanım (web/ içinden): npm run admin -- <eposta>
// Parolayı ekrana yansıtmadan sorar (YONETICI_PAROLA ortamda varsa onu kullanır: SSH olmayan Hostinger derlemesi); e-posta varsa parolasını günceller. Rol: yonetici, üç site.
import { existsSync } from "node:fs";
import { createInterface } from "node:readline";

if (existsSync(".env")) process.loadEnvFile(); // web/.env (yoksa ortamdaki değişkenler); @/db içe aktarılmadan önce

const eposta = (process.argv[2] ?? process.env.YONETICI_EPOSTA)?.trim().toLowerCase(); // utf8mb4_turkish_ci 'I' ile 'i'yi ayırır
if (!eposta || !eposta.includes("@")) {
  console.error("Kullanım: npm run admin -- <eposta>");
  process.exit(1);
}

const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: process.stdin.isTTY });
(rl as unknown as { _writeToOutput: (s: string) => void })._writeToOutput = () => {}; // yazılanı gösterme
const satirlar = rl[Symbol.asyncIterator](); // satırları tamponlar; stdin borudan gelince ikinci satır kaybolmaz
const parolaSor = async (soru: string) => {
  process.stdout.write(soru);
  const { value } = await satirlar.next();
  process.stdout.write("\n");
  return (value as string | undefined) ?? "";
};

// paket CJS; tsx üst düzey await desteklemez
async function main() {
  const ortam = process.env.YONETICI_PAROLA;
  const parola = ortam ?? (await parolaSor("Parola: "));
  if (parola.length < 10) {
    console.error("Parola en az 10 karakter olmalı.");
    process.exit(1);
  }
  if (!ortam && (await parolaSor("Parola (tekrar): ")) !== parola) {
    console.error("Parolalar eşleşmiyor.");
    process.exit(1);
  }

  const { eq } = await import("drizzle-orm");
  const { db } = await import("@/db");
  const { kullanici, kullaniciSite, oturum } = await import("@/db/schema");
  const { hashPassword } = await import("@/lib/auth/password");
  const { SITE_KEYS } = await import("@/lib/site");

  const parolaHash = await hashPassword(parola);
  await db.insert(kullanici).values({ eposta, parolaHash, rol: "yonetici" }).onDuplicateKeyUpdate({ set: { parolaHash, rol: "yonetici" } });
  const [{ id }] = await db.select({ id: kullanici.id }).from(kullanici).where(eq(kullanici.eposta, eposta));
  await db.delete(kullaniciSite).where(eq(kullaniciSite.kullaniciId, id));
  await db.insert(kullaniciSite).values(SITE_KEYS.map((site) => ({ kullaniciId: id, site })));
  await db.delete(oturum).where(eq(oturum.kullaniciId, id)); // parola değişince açık oturumlar kapansın

  console.log(`Yönetici hazır: ${eposta} (id ${id}, siteler: ${SITE_KEYS.join(", ")})`);
}

main().then(
  () => process.exit(0),
  (e) => {
    console.error(e);
    process.exit(1);
  },
);
