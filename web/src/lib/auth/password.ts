import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scryptAsync = promisify(scrypt) as (p: string, salt: Buffer, len: number) => Promise<Buffer>;
const UZUNLUK = 64;

/** `scrypt$<salt hex>$<hash hex>` biçiminde parola özeti. */
export async function hashPassword(p: string): Promise<string> {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString("hex")}$${(await scryptAsync(p, salt, UZUNLUK)).toString("hex")}`;
}

export async function verifyPassword(p: string, stored: string): Promise<boolean> {
  const [tur, salt, hash] = stored.split("$");
  if (tur !== "scrypt" || !salt || !hash) return false;
  const beklenen = Buffer.from(hash, "hex");
  if (beklenen.length !== UZUNLUK) return false;
  return timingSafeEqual(await scryptAsync(p, Buffer.from(salt, "hex"), UZUNLUK), beklenen);
}
