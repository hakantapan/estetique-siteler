"use client";

import { useRouter } from "next/navigation";
import { startTransition, useActionState, useState, type ReactNode } from "react";
import { kayitHatasi } from "@/components/panel/kayitHatasi";
import { kategoriKaydet, type KayitSonuc } from "../../actions";

type Renk = "koyu" | "bordo" | "acik";
type Kayit = { ad: string; aciklama: string | null; renk: Renk; genis: boolean; birim: string | null };
const RENKLER = [["koyu", "Koyu"], ["bordo", "Bordo"], ["acik", "Açık"]] as const;
const KART_LISTE = 4; // önizlemede gösterilen öne çıkan sayısı

type Props = {
  site: string;
  id: number | null;
  kayit: Kayit;
  varsayilanBirim: string;
  tedaviSayisi: number;
  oneCikanlar: string[];
  sil?: ReactNode;
};

export function KategoriFormu({ site, id, kayit: k, varsayilanBirim, tedaviSayisi, oneCikanlar, sil }: Props) {
  const router = useRouter();
  const [durum, kaydet, bekliyor] = useActionState<KayitSonuc | null, FormData>(async (_, f) => {
    const r = await kategoriKaydet(site, id, f).catch(kayitHatasi);
    if (r.ok && !id) router.replace(`/panel/${site}/tedaviler/kategori/${r.id}`);
    return r;
  }, null);
  const [degisti, setDegisti] = useState(false);
  // önizleme için alanların anlık değerleri (alanlar yine kontrolsüz; form gönderimi FormData ile)
  const [o, setO] = useState({ ad: k.ad, aciklama: k.aciklama ?? "", renk: k.renk, genis: k.genis, birim: k.birim ?? "" });
  const hatalar = durum && !durum.ok ? durum.hatalar : {};
  const ek = (ad: string, yardim?: string) => (
    <div id={`${ad}-ek`}>
      {yardim && <small>{yardim}</small>}
      {hatalar[ad] && <p className="panel-hata" role="alert">{hatalar[ad]}</p>}
    </div>
  );
  const kalan = tedaviSayisi - Math.min(oneCikanlar.length, KART_LISTE);

  return (
    <form
      className="panel-form ayar kat"
      onChange={(e) => {
        setDegisti(true);
        const f = new FormData(e.currentTarget);
        setO({ ad: String(f.get("ad") ?? ""), aciklama: String(f.get("aciklama") ?? ""), renk: (f.get("renk") as Renk) ?? "acik", genis: f.has("genis"), birim: String(f.get("birim") ?? "") });
      }}
      onSubmit={(e) => {
        e.preventDefault();
        setDegisti(false);
        const f = new FormData(e.currentTarget);
        startTransition(() => kaydet(f));
      }}
    >
      <div className="kat-izgara">
        <section className="panel-bolum kat-alanlar">
          <h2 className="ayar-bolum-baslik">Kart bilgileri</h2>
          <div className="panel-alan">
            <label htmlFor="ad">Ad</label>
            <input id="ad" name="ad" defaultValue={k.ad} aria-invalid={!!hatalar.ad} aria-describedby="ad-ek" />
            {ek("ad", "Kartın ve menü sütununun başlığı.")}
          </div>
          <div className="panel-alan">
            <label htmlFor="aciklama">Açıklama</label>
            <textarea id="aciklama" name="aciklama" rows={3} defaultValue={k.aciklama ?? ""} aria-describedby="aciklama-ek" />
            {ek("aciklama", "Kartta başlığın altında görünür.")}
          </div>
          <fieldset className="panel-alan kat-renk" aria-describedby="renk-ek">
            <legend className="panel-etiket">Kart rengi</legend>
            <div className="kat-renkler">
              {RENKLER.map(([v, ad]) => (
                <label key={v} className={`kat-renk-secim kat-renk-secim--${v}`}>
                  <input type="radio" name="renk" value={v} defaultChecked={k.renk === v} />
                  <span className="kat-renk-ornek" aria-hidden="true" />
                  {ad}
                </label>
              ))}
            </div>
            {ek("renk")}
          </fieldset>
          <div className="panel-alan">
            <label htmlFor="birim">Sayaç birimi</label>
            <input id="birim" name="birim" defaultValue={k.birim ?? ""} placeholder={varsayilanBirim} aria-invalid={!!hatalar.birim} aria-describedby="birim-ek" />
            {ek("birim", `Kartta "${String(tedaviSayisi).padStart(2, "0")} ${o.birim || varsayilanBirim}" gibi görünür. Boşsa "${varsayilanBirim}".`)}
          </div>
          <label className="panel-onay">
            <input type="checkbox" name="genis" defaultChecked={k.genis} /> Geniş kart (ana sayfada iki sütun kaplar)
          </label>
        </section>

        <aside className="panel-bolum kat-onizleme-kap" aria-label="Kart önizlemesi">
          <div className="pano-blok-ust">
            <h2>Önizleme</h2>
            <span className="tdv-sayi">{o.genis ? "Geniş kart" : "Normal kart"}</span>
          </div>
          <div className={`kat-kart kat-kart--${o.renk}${o.genis ? " kat-kart--genis" : ""}`}>
            <h3>{o.ad || "Kategori adı"}</h3>
            <div className="kat-kart-sayi">{String(tedaviSayisi).padStart(2, "0")} {o.birim || varsayilanBirim}</div>
            {o.aciklama && <p className="kat-kart-aciklama">{o.aciklama}</p>}
            <ul>
              {oneCikanlar.slice(0, KART_LISTE).map((ad) => <li key={ad}><span>{ad}</span><i aria-hidden="true">↗</i></li>)}
              {kalan > 0 && <li className="kat-kart-daha"><span>+{kalan} işlem daha · tümünü gör</span><i aria-hidden="true">↗</i></li>}
              {!tedaviSayisi && <li className="kat-kart-daha"><span>Bu kategoride henüz yayında tedavi yok</span></li>}
            </ul>
          </div>
          <p className="panel-soluk kat-not">Kartta tedavilerden “Ana sayfa kartında öne çıkar” işaretli olanlar listelenir. Sitedeki çizim ve tam boyut önizlemede gösterilmez.</p>
        </aside>
      </div>

      <div className="panel-kayit ayar-kayit">
        <span className="ayar-kayit-durum">
          {durum?.ok && !degisti && <span role="status" className="panel-tamam">Kaydedildi.</span>}
          {durum && !durum.ok && <span role="alert" className="panel-hata">{hatalar.form ?? "Kaydedilmedi: işaretli alanlardaki hataları düzeltin."}</span>}
          {degisti && !(durum && !durum.ok) && <span className="panel-soluk">Kaydedilmemiş değişiklik var.</span>}
        </span>
        <span className="kat-kayit-dugmeler">
          {sil && <span className="kat-sil">{sil}</span>}
          <button type="submit" disabled={bekliyor}>{bekliyor ? "Kaydediliyor…" : "Kaydet"}</button>
        </span>
      </div>
    </form>
  );
}
