"use client";

import { useActionState } from "react";
import { girisYap } from "./actions";

export default function GirisSayfasi() {
  const [durum, eylem, bekliyor] = useActionState(girisYap, { hata: "" });
  return (
    <main>
      <form action={eylem}>
        <label htmlFor="eposta">E-posta</label>
        <input id="eposta" name="eposta" type="email" autoComplete="username" required />
        <label htmlFor="parola">Parola</label>
        <input id="parola" name="parola" type="password" autoComplete="current-password" required />
        <p role="alert" aria-live="polite">{durum.hata}</p>
        <button type="submit" disabled={bekliyor}>Giriş yap</button>
      </form>
    </main>
  );
}
