import { randomBytes } from "node:crypto";
import { and, eq, gt, sql } from "drizzle-orm";
import { cookies } from "next/headers";
import { db } from "@/db";
import { kullanici, kullaniciSite, oturum } from "@/db/schema";
import type { SiteKey } from "@/lib/site";

export const OTURUM_CEREZ = "oturum";
export const OTURUM_SURE_SN = 30 * 24 * 60 * 60; // 30 gün; çerez maxAge'i ile DB bitis aynı

export type OturumKullanici = { id: number; rol: "yonetici" | "editor"; siteler: SiteKey[] };

/** Yalnızca DB'ye oturum yazar, id'yi döner; çerezi çağıran (Server Action) yazar. */
export async function createSession(kullaniciId: number): Promise<string> {
  const id = randomBytes(32).toString("hex");
  await db.insert(oturum).values({ id, kullaniciId, bitis: new Date(Date.now() + OTURUM_SURE_SN * 1000) });
  return id;
}

export async function getSessionUser(): Promise<OturumKullanici | null> {
  const id = (await cookies()).get(OTURUM_CEREZ)?.value;
  if (!id) return null;
  const [k] = await db
    .select({ id: kullanici.id, rol: kullanici.rol })
    .from(oturum)
    .innerJoin(kullanici, eq(kullanici.id, oturum.kullaniciId))
    .where(and(eq(oturum.id, id), gt(oturum.bitis, sql`now()`)));
  if (!k) return null;
  const siteler = await db.select({ site: kullaniciSite.site }).from(kullaniciSite).where(eq(kullaniciSite.kullaniciId, k.id));
  return { ...k, siteler: siteler.map((s) => s.site) };
}

/** Server Action/Route Handler içinden çağrılmalı (çerez silinir). */
export async function destroySession(): Promise<void> {
  const c = await cookies();
  const id = c.get(OTURUM_CEREZ)?.value;
  if (id) await db.delete(oturum).where(eq(oturum.id, id));
  c.delete(OTURUM_CEREZ);
}
