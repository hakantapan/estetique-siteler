"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { login } from "@/lib/auth/login";
import { destroySession, OTURUM_CEREZ, OTURUM_SURE_SN } from "@/lib/auth/session";

const HATA = {
  gecersiz: "E-posta ya da parola hatalı.",
  kilitli: "Çok fazla deneme. 15 dakika sonra tekrar deneyin.",
};

export async function girisYap(_onceki: { hata: string }, form: FormData): Promise<{ hata: string }> {
  const r = await login(String(form.get("eposta") ?? ""), String(form.get("parola") ?? ""));
  if (!r.ok) return { hata: HATA[r.hata] };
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
