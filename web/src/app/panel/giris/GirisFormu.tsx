"use client";

import { useActionState, useState } from "react";
import { Ikon, MorpheoLogo } from "@/components/panel/Ikon";
import { girisYap } from "./actions";

const OZELLIKLER = [
  { ikon: "tedavi", metin: "Tedaviler, kategoriler ve detay sayfaları" },
  { ikon: "blog", metin: "Blog yazıları, SSS ve Hakkımda" },
  { ikon: "talep", metin: "Randevu formundan gelen talepler" },
] as const;

export function GirisFormu() {
  const [durum, eylem, bekliyor] = useActionState(girisYap, { hata: "" });
  const [goster, setGoster] = useState(false);
  return (
    <div className="giris-pencere">
      <aside className="giris-tanitim">
        <p className="giris-marka"><MorpheoLogo /><span>Morpheo</span></p>
        <div className="giris-tanitim-metin">
          <h2>Doktor sitelerini tek yerden yönet</h2>
          <p>Dr. Jehat Kızılkan ve Dr. Betül Kızılkan sitelerinin içeriği bu panelde.</p>
        </div>
        <ul className="giris-ozellikler">
          {OZELLIKLER.map((o) => (
            <li key={o.metin}><span><Ikon ad={o.ikon} boyut={15} /></span>{o.metin}</li>
          ))}
        </ul>
      </aside>

      <form action={eylem} className="panel-giris">
        <p className="giris-marka giris-marka--mobil"><MorpheoLogo /><span>Morpheo</span></p>
        <h1>Tekrar hoş geldin</h1>
        <p className="giris-alt">Devam etmek için hesabınla giriş yap.</p>

        <label htmlFor="eposta">E-posta</label>
        <div className="giris-alan">
          <Ikon ad="talep" boyut={16} />
          <input id="eposta" name="eposta" type="email" autoComplete="username" defaultValue={durum.eposta} placeholder="ornek@eposta.com" required />
        </div>

        <label htmlFor="parola">Parola</label>
        <div className="giris-alan">
          <Ikon ad="kilit" boyut={16} />
          <input id="parola" name="parola" type={goster ? "text" : "password"} autoComplete="current-password" placeholder="••••••••" required />
          <button type="button" className="giris-goster" onClick={() => setGoster(!goster)} aria-pressed={goster}>
            {goster ? "Gizle" : "Göster"}
          </button>
        </div>

        <p role="alert" aria-live="polite" className={durum.hata ? "giris-hata" : "giris-hata giris-hata--bos"}>{durum.hata}</p>
        <button type="submit" className="giris-dugme" disabled={bekliyor}>{bekliyor ? "Giriş yapılıyor…" : "Giriş yap"}</button>
        <p className="giris-not">Parolanı unuttuysan bir yöneticiden sıfırlamasını iste.</p>
      </form>
    </div>
  );
}
