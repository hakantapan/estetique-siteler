import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, ne, sql } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { kullanici, kullaniciSite, oturum } from "@/db/schema";
import type { SiteKey } from "@/lib/site";

export const OTURUM_CEREZ = "oturum";
export const OTURUM_SURE_SN = 30 * 24 * 60 * 60; // 30 gün; çerez maxAge'i ile DB bitis aynı

export type OturumKullanici = { id: number; eposta: string; rol: "yonetici" | "editor"; siteler: SiteKey[] };

// DB sızarsa oturum kimlikleri çerez olarak kullanılamasın: tabloda yalnız özet durur
const ozet = (cerez: string) => createHash("sha256").update(cerez).digest("hex");

/** DB'ye oturumun özetini yazar, çerez değerini döner; çerezi çağıran (Server Action) yazar. */
export async function createSession(kullaniciId: number): Promise<string> {
  const cerez = randomBytes(32).toString("hex");
  await db.insert(oturum).values({ id: ozet(cerez), kullaniciId, bitis: new Date(Date.now() + OTURUM_SURE_SN * 1000) });
  return cerez;
}

export async function getSessionUser(): Promise<OturumKullanici | null> {
  const cerez = (await cookies()).get(OTURUM_CEREZ)?.value;
  if (!cerez) return null;
  const [k] = await db
    .select({ id: kullanici.id, eposta: kullanici.eposta, rol: kullanici.rol })
    .from(oturum)
    .innerJoin(kullanici, eq(kullanici.id, oturum.kullaniciId))
    .where(and(eq(oturum.id, ozet(cerez)), gt(oturum.bitis, sql`now()`)));
  if (!k) return null;
  const siteler = await db.select({ site: kullaniciSite.site }).from(kullaniciSite).where(eq(kullaniciSite.kullaniciId, k.id));
  return { ...k, siteler: siteler.map((s) => s.site) };
}

/**
 * Geçerli oturum yoksa /panel/giris'e yönlendirir (redirect fırlatır).
 * Kural: her panel sayfası ve her panel Server Action'ı ilk iş bunu çağırır. (korumali)/layout.tsx de çağırır,
 * ama Next'te layout istemci gezinmesinde yeniden çalışmaz ve alt segmentlerin render'ını durdurmaz; tek başına yetmez.
 */
export async function requireUser(): Promise<OturumKullanici> {
  return (await getSessionUser()) ?? redirect("/panel/giris");
}

/** Server Action/Route Handler içinden çağrılmalı (çerez silinir). */
export async function destroySession(): Promise<void> {
  const c = await cookies();
  const cerez = c.get(OTURUM_CEREZ)?.value;
  if (cerez) await db.delete(oturum).where(eq(oturum.id, ozet(cerez)));
  c.delete(OTURUM_CEREZ);
}

/** Kullanıcının bu tarayıcıdaki oturumu dışındaki bütün oturumlarını kapatır (parola değişince). */
export async function digerOturumlariKapat(kullaniciId: number): Promise<void> {
  const cerez = (await cookies()).get(OTURUM_CEREZ)?.value ?? "";
  await db.delete(oturum).where(and(eq(oturum.kullaniciId, kullaniciId), ne(oturum.id, ozet(cerez))));
}
