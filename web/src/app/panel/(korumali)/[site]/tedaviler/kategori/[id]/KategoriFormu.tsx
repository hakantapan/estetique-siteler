"use client";

import { useRouter } from "next/navigation";
import { startTransition, useActionState, useState } from "react";
import { kayitHatasi } from "@/components/panel/kayitHatasi";
import { kategoriKaydet, type KayitSonuc } from "../../actions";

type Kayit = { ad: string; aciklama: string | null; renk: "koyu" | "bordo" | "acik"; genis: boolean; birim: string | null };
const RENKLER = [["koyu", "Koyu"], ["bordo", "Bordo"], ["acik", "Açık"]] as const;

export function KategoriFormu({ site, id, kayit: k, varsayilanBirim }: { site: string; id: number | null; kayit: Kayit; varsayilanBirim: string }) {
  const router = useRouter();
  const [durum, kaydet, bekliyor] = useActionState<KayitSonuc | null, FormData>(async (_, f) => {
    const r = await kategoriKaydet(site, id, f).catch(kayitHatasi);
    if (r.ok && !id) router.replace(`/panel/${site}/tedaviler/kategori/${r.id}`);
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
        const f = new FormData(e.currentTarget);
        startTransition(() => kaydet(f));
      }}
    >
      <section className="panel-bolum">
        <div className="panel-izgara">
          <div className="panel-alan">
            <label htmlFor="ad">Ad</label>
            <input id="ad" name="ad" defaultValue={k.ad} aria-invalid={!!hatalar.ad} aria-describedby="ad-ek" />
            {ek("ad")}
          </div>
          <div className="panel-alan">
            <label htmlFor="aciklama">Açıklama</label>
            <textarea id="aciklama" name="aciklama" rows={3} defaultValue={k.aciklama ?? ""} aria-describedby="aciklama-ek" />
            {ek("aciklama", "Ana sayfa kartında görünür.")}
          </div>
          <div className="panel-alan">
            <label htmlFor="renk">Kart rengi</label>
            <select id="renk" name="renk" defaultValue={k.renk} aria-invalid={!!hatalar.renk} aria-describedby="renk-ek">
              {RENKLER.map(([v, ad]) => <option key={v} value={v}>{ad}</option>)}
            </select>
            {ek("renk")}
          </div>
          <div className="panel-alan">
            <label htmlFor="birim">Sayaç birimi</label>
            <input id="birim" name="birim" defaultValue={k.birim ?? ""} aria-invalid={!!hatalar.birim} aria-describedby="birim-ek" />
            {ek("birim", `Kartta "08 uygulama" gibi görünür. Boşsa site ayarındaki "${varsayilanBirim}".`)}
          </div>
          <label className="panel-onay">
            <input type="checkbox" name="genis" defaultChecked={k.genis} /> Geniş kart
          </label>
        </div>
      </section>
      <div className="panel-kayit">
        <button type="submit" disabled={bekliyor}>Kaydet</button>
        {durum?.ok && !degisti && <p role="status" className="panel-tamam">Kaydedildi.</p>}
        {durum && !durum.ok && <p role="alert" className="panel-hata">{hatalar.form ?? "Kaydedilmedi: işaretli alanlardaki hataları düzeltin."}</p>}
      </div>
    </form>
  );
}
