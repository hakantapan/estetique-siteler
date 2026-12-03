"use client";

import { useActionState } from "react";
import { MorpheoLogo } from "@/components/panel/Ikon";
import { girisYap } from "./actions";

export function GirisFormu() {
  const [durum, eylem, bekliyor] = useActionState(girisYap, { hata: "" });
  return (
    <form action={eylem} className="panel-giris">
      <p className="panel-giris-marka"><MorpheoLogo /><span>Morpheo</span></p>
      <h1>Panel girişi</h1>
      <label htmlFor="eposta">E-posta</label>
      <input id="eposta" name="eposta" type="email" autoComplete="username" required />
      <label htmlFor="parola">Parola</label>
      <input id="parola" name="parola" type="password" autoComplete="current-password" required />
      <p role="alert" aria-live="polite" className="panel-hata">{durum.hata}</p>
      <button type="submit" disabled={bekliyor}>Giriş yap</button>
    </form>
  );
}
