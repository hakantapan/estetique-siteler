"use client";

import { startTransition, useActionState, useState } from "react";
import { kayitHatasi } from "@/components/panel/kayitHatasi";
import type { KullaniciSonuc } from "../kullanicilar/actions";
import { parolaDegistir } from "./actions";

const ALANLAR = [
  ["mevcut", "Mevcut parola", "current-password", undefined],
  ["yeni", "Yeni parola", "new-password", "En az 10 karakter."],
  ["tekrar", "Yeni parola (tekrar)", "new-password", undefined],
] as const;

// KullaniciFormu ile aynı desen; başarıda alanlar boşalır, hatada yazılanlar kalır
export function ParolaFormu() {
  const [durum, kaydet, bekliyor] = useActionState<KullaniciSonuc | null, { f: FormData; form: HTMLFormElement }>(async (_, { f, form }) => {
    const r = await parolaDegistir(f).catch(kayitHatasi);
    if (r.ok) form.reset();
    return r;
  }, null);
  const [degisti, setDegisti] = useState(false);
  const hatalar = durum && !durum.ok ? durum.hatalar : {};
  return (
    <form
      className="panel-form"
      onChange={() => setDegisti(true)}
      onSubmit={(e) => {
        e.preventDefault();
        setDegisti(false);
        const form = e.currentTarget;
        startTransition(() => kaydet({ f: new FormData(form), form }));
      }}
    >
      <div className="panel-izgara hesap-izgara">
        {ALANLAR.map(([ad, etiket, ac, yardim]) => (
          <div key={ad} className="panel-alan">
            <label htmlFor={ad}>{etiket}</label>
            <input id={ad} name={ad} type="password" required minLength={ad === "mevcut" ? undefined : 10} autoComplete={ac} aria-invalid={!!hatalar[ad]} aria-describedby={`${ad}-ek`} />
            <div id={`${ad}-ek`}>
              {yardim && <small>{yardim}</small>}
              {hatalar[ad] && <p className="panel-hata" role="alert">{hatalar[ad]}</p>}
            </div>
          </div>
        ))}
      </div>
      <div className="panel-kayit">
        <button type="submit" disabled={bekliyor}>Parolayı değiştir</button>
        {durum?.ok && !degisti && <p role="status" className="panel-tamam">Parola değiştirildi. Diğer cihazlardaki oturumlar kapatıldı.</p>}
        {durum && !durum.ok && <p role="alert" className="panel-hata">{hatalar.form ?? "Değiştirilmedi: işaretli alanları düzeltin."}</p>}
      </div>
    </form>
  );
}
