"use client";

import { useRouter } from "next/navigation";
import { startTransition, useActionState, useState } from "react";
import { kayitHatasi } from "@/components/panel/kayitHatasi";
import type { KullaniciSonuc } from "./actions";

const SITE_ADI = { jehat: "Jehat Kızılkan", betul: "Betül Kızılkan" } as const; // SiteSecici ile aynı

type Props = {
  /** Bağlı Server Action (ör. `kullaniciGuncelle.bind(null, id)`); yetkiyi sunucu denetler. */
  gonder: (f: FormData) => Promise<KullaniciSonuc>;
  /** Gösterilecek alanlar: e-posta, geçici parola, rol + siteler. */
  eposta?: boolean;
  parola?: boolean;
  rolSite?: { rol: "yonetici" | "editor"; siteler: string[] };
  dugme: string;
  tamam: string;
  /** Başarıda alanlar boşalsın (yeni kullanıcı, parola sıfırlama). */
  temizle?: boolean;
};

// Ayarlar formuyla aynı desen: onSubmit + startTransition, hatalı formda yazılanlar kalır
export function KullaniciFormu({ gonder, eposta, parola, rolSite, dugme, tamam, temizle }: Props) {
  const router = useRouter();
  const [durum, kaydet, bekliyor] = useActionState<KullaniciSonuc | null, { f: FormData; form: HTMLFormElement }>(async (_, { f, form }) => {
    const r = await gonder(f).catch(kayitHatasi);
    if (r.ok) {
      if (temizle) form.reset();
      router.refresh();
    }
    return r;
  }, null);
  const [degisti, setDegisti] = useState(false);
  const hatalar = durum && !durum.ok ? durum.hatalar : {};
  const ek = (ad: string, yardim?: string) => (
    <div id={`${ad}-ek`}>
      {yardim && <small>{yardim}</small>}
      {hatalar[ad] && <p className="panel-hata" role="alert">{hatalar[ad]}</p>}
    </div>
  );

  return (
    <form
      className="panel-form"
      onChange={() => setDegisti(true)}
      onSubmit={(e) => {
        e.preventDefault();
        setDegisti(false);
        const form = e.currentTarget;
        const f = new FormData(form);
        startTransition(() => kaydet({ f, form }));
      }}
    >
      <div className={rolSite && (eposta || parola) ? "panel-izgara kul-izgara" : "panel-izgara"}>
        {eposta && (
          <div className="panel-alan">
            <label htmlFor="eposta">E-posta</label>
            <input id="eposta" name="eposta" type="email" required autoComplete="off" aria-invalid={!!hatalar.eposta} aria-describedby="eposta-ek" />
            {ek("eposta")}
          </div>
        )}
        {parola && (
          <div className="panel-alan">
            <label htmlFor="parola">Geçici parola</label>
            <input id="parola" name="parola" type="text" required minLength={10} autoComplete="new-password" aria-invalid={!!hatalar.parola} aria-describedby="parola-ek" />
            {ek("parola", "En az 10 karakter. Kullanıcıya güvenli bir yoldan iletin.")}
          </div>
        )}
        {rolSite && (
          <>
            <fieldset className="panel-alan kul-secim" aria-describedby="rol-ek">
              <legend className="panel-etiket">Rol</legend>
              <div className="kul-rol">
                {([
                  ["editor", "Editör", "Yalnız seçili sitelerin içeriğini düzenler."],
                  ["yonetici", "Yönetici", "Bütün siteleri ve kullanıcıları yönetir."],
                ] as const).map(([v, ad, acik]) => (
                  <label key={v} className="kul-rol-kart">
                    <input type="radio" name="rol" value={v} defaultChecked={rolSite.rol === v} />
                    <span><b>{ad}</b><small>{acik}</small></span>
                  </label>
                ))}
              </div>
              {ek("rol")}
            </fieldset>
            <fieldset className="panel-alan kul-secim" aria-describedby="siteler-ek">
              <legend className="panel-etiket">Siteler</legend>
              <div className="kul-siteler">
                {(Object.keys(SITE_ADI) as (keyof typeof SITE_ADI)[]).map((s) => (
                  <label key={s} className="kul-site">
                    <input type="checkbox" name="siteler" value={s} defaultChecked={rolSite.siteler.includes(s)} />
                    <span>Dr. {SITE_ADI[s]}</span>
                  </label>
                ))}
              </div>
              {ek("siteler", "Editör yalnız seçili sitelerde çalışır; yönetici hepsini görür.")}
            </fieldset>
          </>
        )}
      </div>
      <div className="panel-kayit">
        <button type="submit" disabled={bekliyor}>{dugme}</button>
        {durum?.ok && !degisti && <p role="status" className="panel-tamam">{tamam}</p>}
        {durum && !durum.ok && <p role="alert" className="panel-hata">{hatalar.form ?? "Kaydedilmedi: işaretli alanlardaki hataları düzeltin."}</p>}
      </div>
    </form>
  );
}
