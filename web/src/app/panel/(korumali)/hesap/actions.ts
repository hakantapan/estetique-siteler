"use server";

import { eq } from "drizzle-orm";
import { db } from "@/db";
import { kullanici } from "@/db/schema";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { digerOturumlariKapat, requireUser } from "@/lib/auth/session";
import { dbHatasi } from "@/lib/panel/dbHata";
import { sinirSayaci } from "@/lib/sinir";
import type { KullaniciSonuc } from "../kullanicilar/actions";

// çalınmış bir oturumla mevcut parolayı tahmin etmeyi yavaşlatır: kullanıcı başına 15 dakikada 5 deneme
// ponytail: süreç içi sayaç; yeniden başlayınca sıfırlanır
const sinirAsildi = sinirSayaci(15 * 60 * 1000, 5);

/** Girişli kullanıcı kendi parolasını değiştirir; bu tarayıcıdaki oturum kalır, diğerleri kapanır. */
export async function parolaDegistir(form: FormData): Promise<KullaniciSonuc> {
  const ben = await requireUser();
  const mevcut = String(form.get("mevcut") ?? "");
  const yeni = String(form.get("yeni") ?? "");
  const tekrar = String(form.get("tekrar") ?? "");
  const hatalar: Record<string, string> = {};
  if (!mevcut) hatalar.mevcut = "Mevcut parolanızı girin.";
  if (yeni.length < 10) hatalar.yeni = "Yeni parola en az 10 karakter olmalı.";
  else if (yeni === mevcut) hatalar.yeni = "Yeni parola eskisinden farklı olmalı.";
  if (tekrar !== yeni) hatalar.tekrar = "Parolalar aynı değil.";
  if (Object.keys(hatalar).length) return { ok: false, hatalar };

  if (sinirAsildi(String(ben.id))) return { ok: false, hatalar: { form: "Çok fazla deneme. 15 dakika sonra tekrar deneyin." } };
  const [k] = await db.select({ parolaHash: kullanici.parolaHash }).from(kullanici).where(eq(kullanici.id, ben.id));
  if (!k || !(await verifyPassword(mevcut, k.parolaHash))) return { ok: false, hatalar: { mevcut: "Mevcut parola hatalı." } };

  const parolaHash = await hashPassword(yeni);
  const hata = await db
    .update(kullanici)
    .set({ parolaHash })
    .where(eq(kullanici.id, ben.id))
    .then(() => digerOturumlariKapat(ben.id))
    .then(() => null)
    .catch((e) => dbHatasi(e, "parolaDegistir")); // params parola özetini taşır
  return hata ? { ok: false, hatalar: { form: hata } } : { ok: true };
}
