"use client";

import { useRouter } from "next/navigation";
import { startTransition, useActionState, useRef, useState } from "react";
import { CanliOnizleme } from "@/components/panel/CanliOnizleme";
import { Editor } from "@/components/panel/Editor";
import { kayitHatasi } from "@/components/panel/kayitHatasi";
import { MedyaSec } from "@/components/panel/MedyaSec";
import type { PanelSite } from "@/lib/panel/yetki";
import type { KayitSonuc } from "../../tedaviler/actions";
import { blogKaydet } from "../actions";

export type BlogKayit = {
  baslik: string;
  slug: string;
  ozet: string | null;
  govde: string;
  kapak: string | null;
  kategoriId: number | null;
  yazar: string | null;
  durum: "taslak" | "yayinda";
  yayinTarihi: string; // datetime-local, İstanbul saati; boş olabilir
  seoBaslik: string | null;
  seoAciklama: string | null;
};

type Props = { site: PanelSite; id: number | null; kayit: BlogKayit; kategoriler: { id: number; ad: string }[] };
type Secenek = { uzun?: boolean; yardim?: string; tip?: string };

export function BlogFormu({ site, id, kayit: k, kategoriler }: Props) {
  const router = useRouter();
  // TedaviFormu'ndaki gibi onSubmit + startTransition: hatalı gönderimde yazılanlar kaybolmaz
  const [durum, kaydet, bekliyor] = useActionState<KayitSonuc | null, FormData>(async (_, f) => {
    const r = await blogKaydet(site, id, f).catch(kayitHatasi);
    if (r.ok && !id) router.replace(`/panel/${site}/blog/${r.id}`); // yeni kayıt: sonraki kayıtlar güncellesin
    return r;
  }, null);
  const [degisti, setDegisti] = useState(false);
  const hatalar = durum && !durum.ok ? durum.hatalar : {};
  const formRef = useRef<HTMLFormElement>(null);
  const [surum, setSurum] = useState(0); // her değişiklikte artar; önizleme bunu bekler
  const degis = () => { setDegisti(true); setSurum((n) => n + 1); };

  const ek = (ad: string, yardim?: string) => (
    <div id={`${ad}-ek`}>
      {yardim && <small>{yardim}</small>}
      {hatalar[ad] && <p className="panel-hata" role="alert">{hatalar[ad]}</p>}
    </div>
  );
  const alan = (ad: string, etiket: string, deger: string, { uzun, yardim, tip = "text" }: Secenek = {}) => (
    <div className="panel-alan">
      <label htmlFor={ad}>{etiket}</label>
      {uzun ? (
        <textarea id={ad} name={ad} defaultValue={deger} rows={3} aria-invalid={!!hatalar[ad]} aria-describedby={`${ad}-ek`} />
      ) : (
        <input id={ad} name={ad} type={tip} defaultValue={deger} aria-invalid={!!hatalar[ad]} aria-describedby={`${ad}-ek`} />
      )}
      {ek(ad, yardim)}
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
        <h2>Yazı</h2>
        <div className="panel-izgara">
          {alan("baslik", "Başlık", k.baslik)}
          {alan("slug", "Adres (slug)", k.slug, { yardim: "Boşsa başlıktan üretilir. Sayfa adresi: /blog/<adres>" })}
          {alan("ozet", "Özet", k.ozet ?? "", { uzun: true, yardim: "Blog listesindeki kartta görünür." })}
        </div>
        <div className="panel-alan">
          <span className="panel-etiket">Yazı gövdesi</span>
          <Editor name="govde" deger={k.govde} site={site} onDegis={degis} />
          {ek("govde", "Bağlantı eklemek için önce metni seçin.")}
        </div>
      </section>

      <section className="panel-bolum">
        <h2>Yayın</h2>
        <div className="panel-izgara">
          <div className="panel-alan">
            <label htmlFor="durum">Durum</label>
            <select id="durum" name="durum" defaultValue={k.durum} aria-invalid={!!hatalar.durum} aria-describedby="durum-ek">
              <option value="taslak">Taslak (sitede görünmez)</option>
              <option value="yayinda">Yayında</option>
            </select>
            {ek("durum")}
          </div>
          {alan("yayinTarihi", "Yayın tarihi", k.yayinTarihi, {
            tip: "datetime-local",
            yardim: "İstanbul saati. Yayında ve boşsa kayıt anı; ileri bir tarih yazıyı o zamana kadar gizler.",
          })}
          <div className="panel-alan">
            <label htmlFor="kategoriId">Kategori</label>
            <select id="kategoriId" name="kategoriId" defaultValue={k.kategoriId ?? ""} aria-invalid={!!hatalar.kategoriId} aria-describedby="kategoriId-ek">
              <option value="">Kategorisiz</option>
              {kategoriler.map((x) => <option key={x.id} value={x.id}>{x.ad}</option>)}
            </select>
            {ek("kategoriId", "Kategoriler Blog sayfasında eklenir.")}
          </div>
          {alan("yazar", "Yazar", k.yazar ?? "", { yardim: "Boşsa doktorun adı." })}
          <div className="panel-alan">
            <label htmlFor="kapak">Kapak görseli</label>
            <MedyaSec site={site} name="kapak" deger={k.kapak ?? ""} hatali={!!hatalar.kapak} onDegis={degis} />
            {ek("kapak")}
          </div>
        </div>
      </section>

      <section className="panel-bolum">
        <h2>SEO</h2>
        <div className="panel-izgara">
          {alan("seoBaslik", "Başlık", k.seoBaslik ?? "", { yardim: "Boşsa \"<yazı başlığı> | <doktor adı>\"." })}
          {alan("seoAciklama", "Açıklama", k.seoAciklama ?? "", { uzun: true, yardim: "Boşsa özet." })}
        </div>
      </section>

      <div className="panel-kayit ayar-kayit">
        <button type="submit" disabled={bekliyor}>Kaydet</button>
        {id && <a href={`/panel/${site}/onizleme/blog/${id}`} target="_blank" rel="noopener">Kaydedilmiş hâli aç ↗</a>}
        {durum?.ok && !degisti && <p role="status" className="panel-tamam">Kaydedildi.</p>}
        {durum && !durum.ok && <p role="alert" className="panel-hata">{hatalar.form ?? "Kaydedilmedi: işaretli alanlardaki hataları düzeltin."}</p>}
      </div>
    </form>
    <CanliOnizleme site={site} tur="blog" form={formRef} surum={surum} />
    </div>
  );
}
