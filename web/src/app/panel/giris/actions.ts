"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { login } from "@/lib/auth/login";
import { destroySession, OTURUM_CEREZ, OTURUM_SURE_SN } from "@/lib/auth/session";
import { istemciIp } from "@/lib/sinir";

const HATA = {
  gecersiz: "E-posta ya da parola hatalı.",
  kilitli: "Çok fazla deneme. 15 dakika sonra tekrar deneyin.",
};

type GirisDurum = { hata: string; eposta?: string };

export async function girisYap(_onceki: GirisDurum, form: FormData): Promise<GirisDurum> {
  const eposta = String(form.get("eposta") ?? "").slice(0, 255); // hatada form sıfırlanınca alan dolu kalsın
  const ip = istemciIp(await headers());
  // DB hatası e-postayı params'ta taşır: hata nesnesi günlüğe yazılmaz, form hata sayfasına düşmez
  const r = await login(eposta, String(form.get("parola") ?? ""), ip).catch(() => null);
  if (!r) {
    console.error("giriş: veritabanı hatası");
    return { hata: "Giriş şu an yapılamıyor. Biraz sonra tekrar deneyin.", eposta };
  }
  if (!r.ok) return { hata: HATA[r.hata], eposta };
  (await cookies()).set(OTURUM_CEREZ, r.oturumId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: OTURUM_SURE_SN,
  });
  redirect("/panel");
}

// Bilerek oturum denetimi yok: süresi geçmiş/geçersiz oturumda da çerez silinsin
export async function cikisYap() {
  await destroySession();
  redirect("/panel/giris");
}
