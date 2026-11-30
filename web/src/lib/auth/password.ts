import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from "node:crypto";

const ESZAMANLI = 2;
let calisan = 0;
const kuyruk: (() => void)[] = [];

/**
 * En fazla 2 iş aynı anda; diğerleri sırayla bekler. Her scrypt ~128 MB bellek ve bir libuv iş parçacığı tutar:
 * giriş seli belleği tüketmesin, iş parçacığı havuzunu (dosya/DNS işleri de kullanır) kilitlemesin.
 * ponytail: süreç içi sınır; birden çok süreçte toplam 2 × süreç sayısı
 */
export async function sirayla<T>(is: () => Promise<T>): Promise<T> {
  if (calisan < ESZAMANLI) calisan++;
  else await new Promise<void>((r) => kuyruk.push(r)); // yer, biten işten doğrudan devralınır
  try {
    return await is();
  } finally {
    const sonraki = kuyruk.shift();
    if (sonraki) sonraki();
    else calisan--;
  }
}

const scryptAsync = (p: string, salt: Buffer, len: number, o: ScryptOptions) =>
  sirayla(() => new Promise<Buffer>((ok, red) => scrypt(p, salt, len, o, (e, k) => (e ? red(e) : ok(k)))));
const UZUNLUK = 64;
const N = 131072, R = 8, P = 1;
// scrypt belleği 128·N·r ≈ 128 MB; Node'un varsayılan 32 MB sınırı yetmez
const MAXMEM = 256 * 1024 * 1024;
const ESKI = { N: 16384, r: 8, p: 1 }; // Plan 1 özetleri: Node varsayılanları, hash'e yazılmamıştı

/** `scrypt$N$r$p$<salt hex>$<hash hex>` biçiminde parola özeti; parametreler özette durur, ileride değişebilir. */
export async function hashPassword(p: string): Promise<string> {
  const salt = randomBytes(16);
  const h = await scryptAsync(p, salt, UZUNLUK, { N, r: R, p: P, maxmem: MAXMEM });
  return `scrypt$${N}$${R}$${P}$${salt.toString("hex")}$${h.toString("hex")}`;
}

/** Yeni biçimi ve eski `scrypt$<salt>$<hash>` biçimini doğrular. */
export async function verifyPassword(p: string, stored: string): Promise<boolean> {
  const parca = stored.split("$");
  if (parca[0] !== "scrypt") return false;
  let o = ESKI, salt: string, hash: string;
  if (parca.length === 3) [, salt, hash] = parca;
  else if (parca.length === 6 && parca.slice(1, 4).every((x) => /^\d{1,7}$/.test(x))) {
    o = { N: Number(parca[1]), r: Number(parca[2]), p: Number(parca[3]) };
    [salt, hash] = parca.slice(4);
  } else return false;
  const beklenen = Buffer.from(hash, "hex");
  if (!salt || beklenen.length !== UZUNLUK) return false;
  // bozuk parametre (N 2'nin kuvveti değil, bellek sınırı aşılır…) giriş hatası değil, yanlış parola sayılır
  const k = await scryptAsync(p, Buffer.from(salt, "hex"), UZUNLUK, { ...o, maxmem: MAXMEM }).catch(() => null);
  return !!k && timingSafeEqual(k, beklenen);
}
