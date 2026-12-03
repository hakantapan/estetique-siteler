"use client";

import { useRouter } from "next/navigation";
import { startTransition, useActionState, useRef, useState } from "react";
import { CanliOnizleme } from "@/components/panel/CanliOnizleme";
import { kayitHatasi } from "@/components/panel/kayitHatasi";
import { ListeAlani } from "@/components/panel/ListeAlani";
import { MedyaSec } from "@/components/panel/MedyaSec";
import type { TedaviDetay } from "@/db/schema";
import { tedaviKaydet, type KayitSonuc } from "../actions";

export type TedaviKayit = {
  ad: string;
  slug: string;
  kategoriId: number;
  yayinda: boolean;
  oneCikar: boolean;
  oneCikarSira: number | null;
  kisaAciklama: string | null;
  kapak: string | null;
  seoBaslik: string | null;
  seoAciklama: string | null;
  detayYayinda: boolean;
  detay: TedaviDetay | null;
};

type Props = { site: string; id: number | null; kayit: TedaviKayit; kategoriler: { id: number; ad: string }[] };
type Secenek = { uzun?: boolean; yardim?: string; tip?: string; satir?: number };

export function TedaviFormu({ site, id, kayit: k, kategoriler }: Props) {
  const router = useRouter();
  // AyarFormu'daki gibi onSubmit + startTransition: hatalı gönderimde yazılanlar kaybolmaz
  const [durum, kaydet, bekliyor] = useActionState<KayitSonuc | null, FormData>(async (_, f) => {
    const r = await tedaviKaydet(site, id, f).catch(kayitHatasi);
    if (r.ok && !id) router.replace(`/panel/${site}/tedaviler/${r.id}`); // yeni kayıt: sonraki kayıtlar güncellesin
    return r;
  }, null);
  const [degisti, setDegisti] = useState(false);
  const hatalar = durum && !durum.ok ? durum.hatalar : {};
  const d = k.detay ?? {};
  const formRef = useRef<HTMLFormElement>(null);
  const [surum, setSurum] = useState(0); // her değişiklikte artar; önizleme bunu bekler
  const degis = () => { setDegisti(true); setSurum((n) => n + 1); };

  const hataMetni = (ad: string) => hatalar[ad] && <p className="panel-hata" role="alert">{hatalar[ad]}</p>;
  const alan = (ad: string, etiket: string, deger: string, { uzun, yardim, tip = "text", satir = 3 }: Secenek = {}) => (
    <div className="panel-alan">
      <label htmlFor={ad}>{etiket}</label>
      {uzun ? (
        <textarea id={ad} name={ad} defaultValue={deger} rows={satir} aria-invalid={!!hatalar[ad]} aria-describedby={`${ad}-ek`} />
      ) : (
        <input id={ad} name={ad} type={tip} defaultValue={deger} aria-invalid={!!hatalar[ad]} aria-describedby={`${ad}-ek`} />
      )}
      <div id={`${ad}-ek`}>
        {yardim && <small>{yardim}</small>}
        {hataMetni(ad)}
      </div>
    </div>
  );
  const onay = (ad: string, etiket: string, isaretli: boolean) => (
    <div className="panel-alan">
      <label className="panel-onay">
        <input type="checkbox" name={ad} defaultChecked={isaretli} aria-describedby={`${ad}-ek`} /> {etiket}
      </label>
      <div id={`${ad}-ek`}>{hataMetni(ad)}</div>
    </div>
  );
  const paragraflar = (ad: string, baslik: string, liste: string[] | undefined, uzun = true) => (
    <ListeAlani ad={ad} baslik={baslik} satirlar={liste ?? []} yeni="" onDegis={degis} alan={(on, v, i) => alan(on, `${i + 1}.`, v, { uzun, satir: 5 })} />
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
        <h2>Tedavi</h2>
        <div className="panel-izgara">
          {alan("ad", "Ad", k.ad)}
          {alan("slug", "Adres (slug)", k.slug, { yardim: "Boşsa addan üretilir. Sayfa adresi: /tedaviler/<adres>" })}
          <div className="panel-alan">
            <label htmlFor="kategoriId">Kategori</label>
            <select id="kategoriId" name="kategoriId" defaultValue={k.kategoriId || ""} aria-invalid={!!hatalar.kategoriId} aria-describedby="kategoriId-ek">
              <option value="" disabled>Seçin</option>
              {kategoriler.map((x) => <option key={x.id} value={x.id}>{x.ad}</option>)}
            </select>
            <div id="kategoriId-ek">{hataMetni("kategoriId")}</div>
          </div>
          {onay("yayinda", "Yayında (menüde ve kartlarda görünür)", k.yayinda)}
          {onay("oneCikar", "Ana sayfa kartında öne çıkar", k.oneCikar)}
          {alan("oneCikarSira", "Öne çıkan sırası", k.oneCikarSira === null ? "" : String(k.oneCikarSira), { tip: "number", yardim: "Küçük sayı önce; boşsa sona." })}
          {alan("kisaAciklama", "Kısa açıklama", k.kisaAciklama ?? "", { uzun: true })}
          <div className="panel-alan">
            <label htmlFor="kapak">Kapak görseli</label>
            <MedyaSec site={site} name="kapak" deger={k.kapak ?? ""} hatali={!!hatalar.kapak} onDegis={degis} />
            <div id="kapak-ek">{hataMetni("kapak")}</div>
          </div>
        </div>
      </section>

      <section className="panel-bolum">
        <h2>SEO</h2>
        <div className="panel-izgara">
          {alan("seoBaslik", "Başlık", k.seoBaslik ?? "", { yardim: "Boşsa \"<sayfa başlığı> | <doktor adı>\"." })}
          {alan("seoAciklama", "Açıklama", k.seoAciklama ?? "", { uzun: true, yardim: "Boşsa kısa açıklama." })}
        </div>
      </section>

      <section className="panel-bolum">
        <h2>Detay sayfası</h2>
        <div className="panel-izgara">
          {onay("detayYayinda", "Detay sayfası yayında", k.detayYayinda)}
          {alan("detay.guncelleme", "Son güncelleme tarihi", d.guncelleme ?? "", { tip: "date", yardim: "Boşsa 30 Kasım 2026." })}
          {alan("detay.baslik", "Sayfa başlığı", d.baslik ?? "", { yardim: "Parantezli kısım ya da son kelime italik yazılır." })}
          {alan("detay.ozet", "Özet", d.ozet ?? "", { uzun: true })}
        </div>
        <ListeAlani
          ad="detay.kisaca"
          baslik="Kısaca (etiket / değer)"
          satirlar={d.kisaca ?? []}
          yeni={{ etiket: "", deger: "" }}
          onDegis={degis}
          alan={(on, v) => <>{alan(`${on}.etiket`, "Etiket", v.etiket)}{alan(`${on}.deger`, "Değer", v.deger)}</>}
        />
        {paragraflar("detay.hakkinda", "İşlem hakkında (paragraflar)", d.hakkinda)}
        <div className="panel-izgara">{alan("detay.uygunluk.giris", "Kimlere uygun: giriş", d.uygunluk?.giris ?? "", { uzun: true })}</div>
        {paragraflar("detay.uygunluk.liste", "Kimlere uygun: liste", d.uygunluk?.liste, false)}
        <ListeAlani
          ad="detay.surec"
          baslik="Süreç adımları"
          satirlar={d.surec ?? []}
          yeni={{ baslik: "", metin: "" }}
          onDegis={degis}
          alan={(on, v) => <>{alan(`${on}.baslik`, "Başlık", v.baslik)}{alan(`${on}.metin`, "Metin", v.metin, { uzun: true })}</>}
        />
        {paragraflar("detay.iyilesme", "İyileşme ve sonrası (paragraflar)", d.iyilesme)}
        <ListeAlani
          ad="detay.sss"
          baslik="Sık sorulan sorular (düz metin)"
          satirlar={d.sss ?? []}
          yeni={{ soru: "", cevap: "" }}
          onDegis={degis}
          alan={(on, v) => <>{alan(`${on}.soru`, "Soru", v.soru)}{alan(`${on}.cevap`, "Cevap", v.cevap, { uzun: true })}</>}
        />
      </section>

      <div className="panel-kayit ayar-kayit">
        <button type="submit" disabled={bekliyor}>Kaydet</button>
        {id && <a href={`/panel/${site}/onizleme/tedavi/${id}`} target="_blank" rel="noopener">Kaydedilmiş hâli aç ↗</a>}
        {durum?.ok && !degisti && <p role="status" className="panel-tamam">Kaydedildi.</p>}
        {durum && !durum.ok && <p role="alert" className="panel-hata">{hatalar.form ?? "Kaydedilmedi: işaretli alanlardaki hataları düzeltin."}</p>}
      </div>
    </form>
    <CanliOnizleme site={site} tur="tedavi" form={formRef} surum={surum} />
    </div>
  );
}
