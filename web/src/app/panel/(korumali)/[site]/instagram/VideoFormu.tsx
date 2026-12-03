"use client";

import { useRouter } from "next/navigation";
import { startTransition, useActionState, useRef, useState } from "react";
import { CanliOnizleme } from "@/components/panel/CanliOnizleme";
import { kayitHatasi } from "@/components/panel/kayitHatasi";
import { MedyaSec } from "@/components/panel/MedyaSec";
import type { KayitSonuc } from "../tedaviler/actions";
import { videoKaydet } from "./actions";

type Props = { site: string; id: number | null; kayit: { url: string; baslik: string; kapak: string | null } };

export function VideoFormu({ site, id, kayit: k }: Props) {
  const router = useRouter();
  const [durum, kaydet, bekliyor] = useActionState<KayitSonuc | null, FormData>(async (_, f) => {
    const r = await videoKaydet(site, id, f).catch(kayitHatasi);
    if (r.ok && !id) router.replace(`/panel/${site}/instagram?duzenle=${r.id}`); // yeni kayıt: sonraki kayıtlar güncellesin
    else if (r.ok) router.refresh(); // listedeki başlık tazelensin
    return r;
  }, null);
  const [degisti, setDegisti] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const [surum, setSurum] = useState(0);
  const degis = () => { setDegisti(true); setSurum((n) => n + 1); };
  const hatalar = durum && !durum.ok ? durum.hatalar : {};
  const ek = (ad: string, yardim?: string) => (
    <div id={`${ad}-ek`}>
      {yardim && <small>{yardim}</small>}
      {hatalar[ad] && <p className="panel-hata" role="alert">{hatalar[ad]}</p>}
    </div>
  );
  return (
    <div className="onz-duzen">
    <form
      ref={formRef}
      className="panel-form"
      onChange={degis}
      onSubmit={(e) => {
        e.preventDefault();
        setDegisti(false);
        const f = new FormData(e.currentTarget);
        startTransition(() => kaydet(f));
      }}
    >
      <section className="panel-bolum">
        <div className="panel-izgara">
          <div className="panel-alan">
            <label htmlFor="url">Instagram bağlantısı</label>
            <input id="url" name="url" defaultValue={k.url} aria-invalid={!!hatalar.url} aria-describedby="url-ek" />
            {ek("url", "Örnek: https://www.instagram.com/hesap/reel/…/")}
          </div>
          <div className="panel-alan">
            <label htmlFor="baslik">Başlık</label>
            <input id="baslik" name="baslik" defaultValue={k.baslik} aria-invalid={!!hatalar.baslik} aria-describedby="baslik-ek" />
            {ek("baslik", "Videonun altında görünür.")}
          </div>
          <div className="panel-alan">
            <label htmlFor="kapak">Kapak görseli</label>
            <MedyaSec site={site} name="kapak" deger={k.kapak ?? ""} hatali={!!hatalar.kapak} onDegis={degis} />
            {ek("kapak")}
          </div>
        </div>
      </section>
      <div className="panel-kayit ayar-kayit">
        <button type="submit" disabled={bekliyor}>Kaydet</button>
        {durum?.ok && !degisti && <p role="status" className="panel-tamam">Kaydedildi.</p>}
        {durum && !durum.ok && <p role="alert" className="panel-hata">{hatalar.form ?? "Kaydedilmedi: işaretli alanlardaki hataları düzeltin."}</p>}
      </div>
    </form>
    <CanliOnizleme site={site} tur="instagram" form={formRef} surum={surum} ek={{ _id: String(id ?? "") }} />
    </div>
  );
}
