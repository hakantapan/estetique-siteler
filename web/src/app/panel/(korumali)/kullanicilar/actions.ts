"use server";

import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { kullanici, kullaniciSite, oturum } from "@/db/schema";
import { hashPassword } from "@/lib/auth/password";
import { dbHatasi, dbYaz } from "@/lib/panel/dbHata";
import { epostaGecerli } from "@/lib/panel/dogrula";
import { PANEL_SITELERI, requireYonetici, type PanelSite } from "@/lib/panel/yetki";

export type KullaniciSonuc = { ok: true } | { ok: false; hatalar: Record<string, string> };
export type SilSonuc = { ok: true } | { ok: false; hata: string };

const SON_YONETICI = "Sistemde en az bir yönetici kalmalı.";
const BULUNAMADI = "Kullanıcı bulunamadı.";
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Rol ve panel siteleri; hata anahtarı alan adıdır. Scarlet panel sitesi değil, formdan gelse de atılır. */
function rolSiteCoz(form: FormData, hatalar: Record<string, string>) {
  const rol = String(form.get("rol") ?? "");
  if (rol !== "yonetici" && rol !== "editor") hatalar.rol = "Bir rol seçin.";
  const siteler = PANEL_SITELERI.filter((s) => form.getAll("siteler").includes(s));
  if (rol === "editor" && !siteler.length) hatalar.siteler = "Editör için en az bir site seçin.";
  return { rol: rol as "yonetici" | "editor", siteler };
}

function parolaCoz(form: FormData, hatalar: Record<string, string>) {
  const parola = String(form.get("parola") ?? "");
  if (parola.length < 10) hatalar.parola = "Parola en az 10 karakter olmalı.";
  return parola;
}

/** Yalnız panel sitelerinin (jehat/betul) atamalarını değiştirir; başka atamalar (scarlet) kalır. */
async function siteleriYaz(tx: Tx, id: number, siteler: PanelSite[]) {
  await tx.delete(kullaniciSite).where(and(eq(kullaniciSite.kullaniciId, id), inArray(kullaniciSite.site, [...PANEL_SITELERI])));
  if (siteler.length) await tx.insert(kullaniciSite).values(siteler.map((site) => ({ kullaniciId: id, site })));
}

/**
 * Yönetici satırlarını kilitler (FOR UPDATE): eşzamanlı iki düşürme/silme sırayla çalışır, son yönetici kaybolmaz.
 * `id` hariç başka yönetici var mı?
 */
async function baskaYoneticiVar(tx: Tx, id: number) {
  const yoneticiler = await tx.select({ id: kullanici.id }).from(kullanici).where(eq(kullanici.rol, "yonetici")).for("update");
  return yoneticiler.some((y) => y.id !== id);
}

export async function kullaniciEkle(form: FormData): Promise<KullaniciSonuc> {
  await requireYonetici();
  const hatalar: Record<string, string> = {};
  const eposta = String(form.get("eposta") ?? "").trim().toLowerCase(); // utf8mb4_turkish_ci 'I' ile 'i'yi ayırır
  if (!epostaGecerli(eposta)) hatalar.eposta = "Geçerli bir e-posta adresi girin.";
  const parola = parolaCoz(form, hatalar);
  const { rol, siteler } = rolSiteCoz(form, hatalar);
  if (Object.keys(hatalar).length) return { ok: false, hatalar };

  const parolaHash = await hashPassword(parola);
  // benzersiz e-posta indeksi (eşzamanlı eklemede de); diğer hatalar e-posta ve özet sızdırmadan günlüğe
  return dbYaz(
    "kullaniciEkle",
    () =>
      db.transaction(async (tx) => {
        const [r] = await tx.insert(kullanici).values({ eposta, parolaHash, rol }).$returningId();
        await siteleriYaz(tx, r.id, siteler);
        return { ok: true as const };
      }),
    { eposta: "Bu e-posta zaten kayıtlı." },
  );
}

export async function kullaniciGuncelle(id: number, form: FormData): Promise<KullaniciSonuc> {
  await requireYonetici();
  const hatalar: Record<string, string> = {};
  const { rol, siteler } = rolSiteCoz(form, hatalar);
  if (Object.keys(hatalar).length) return { ok: false, hatalar };

  const hata = await db
    .transaction(async (tx) => {
      const [k] = await tx.select({ rol: kullanici.rol }).from(kullanici).where(eq(kullanici.id, id)).for("update");
      if (!k) return BULUNAMADI;
      if (k.rol === "yonetici" && rol === "editor" && !(await baskaYoneticiVar(tx, id))) return SON_YONETICI;
      await tx.update(kullanici).set({ rol }).where(eq(kullanici.id, id));
      await siteleriYaz(tx, id, siteler);
      return null;
    })
    .catch((e) => dbHatasi(e, "kullaniciGuncelle"));
  return hata ? { ok: false, hatalar: { form: hata } } : { ok: true };
}

/** Geçici parola verir; kullanıcının bütün oturumları kapanır (yönetici kendi parolasını sıfırlarsa o da çıkar). */
export async function parolaSifirla(id: number, form: FormData): Promise<KullaniciSonuc> {
  await requireYonetici();
  const hatalar: Record<string, string> = {};
  const parola = parolaCoz(form, hatalar);
  if (Object.keys(hatalar).length) return { ok: false, hatalar };

  const parolaHash = await hashPassword(parola);
  const bulundu = await db
    .transaction(async (tx) => {
      const [r] = await tx.update(kullanici).set({ parolaHash }).where(eq(kullanici.id, id));
      if (!r.affectedRows) return false;
      await tx.delete(oturum).where(eq(oturum.kullaniciId, id));
      return true;
    })
    .catch((e) => dbHatasi(e, "parolaSifirla")); // params parola özetini taşır
  return bulundu ? { ok: true } : { ok: false, hatalar: { form: BULUNAMADI } };
}

/** Kullanıcıyı siler; oturumları ve site atamaları FK cascade ile gider. */
export async function kullaniciSil(id: number): Promise<SilSonuc> {
  await requireYonetici();
  const hata = await db.transaction(async (tx) => {
    const [k] = await tx.select({ rol: kullanici.rol }).from(kullanici).where(eq(kullanici.id, id)).for("update");
    if (!k) return BULUNAMADI;
    if (k.rol === "yonetici" && !(await baskaYoneticiVar(tx, id))) return SON_YONETICI;
    await tx.delete(kullanici).where(eq(kullanici.id, id));
    return null;
  });
  return hata ? { ok: false, hata } : { ok: true };
}
