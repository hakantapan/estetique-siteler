"use client";

import { Fragment, startTransition, useActionState, useRef, useState, type ReactNode } from "react";
import { kayitHatasi } from "@/components/panel/kayitHatasi";
import { MedyaSec } from "@/components/panel/MedyaSec";
import type { SiteAyar, SiteMetin } from "@/db/schema";
import { ayarKaydet, type AyarSonuc } from "./actions";

type Props = { site: string; ayar: SiteAyar; metin: SiteMetin; tedaviler: { slug: string; ad: string }[] };
type Secenek = { uzun?: boolean; yardim?: string; tip?: string; liste?: string; min?: number; max?: number };

export function AyarFormu({ site, ayar: a, metin: m, tedaviler }: Props) {
  // useActionState <form action> ile kullanılırsa React gönderimden sonra alanları ilk değerlerine döndürür (hatalı formda yazılanlar kaybolur);
  // bu yüzden onSubmit + startTransition: alanlar olduğu gibi kalır
  const [durum, kaydet, bekliyor] = useActionState<AyarSonuc | null, FormData>((_, f) => ayarKaydet(site, f).catch(kayitHatasi), null);
  const [degisti, setDegisti] = useState(false);
  const sonId = useRef(a.footerHizmetler.length);
  const [satirlar, setSatirlar] = useState(() => a.footerHizmetler.map((h, id) => ({ ...h, id })));
  const hatalar = durum && !durum.ok ? durum.hatalar : {};

  const alan = (ad: string, etiket: string, deger: string, { uzun, yardim, tip = "text", liste, min, max }: Secenek = {}) => (
    <div className="panel-alan">
      <label htmlFor={ad}>{etiket}</label>
      {uzun ? (
        <textarea id={ad} name={ad} defaultValue={deger} rows={3} aria-invalid={!!hatalar[ad]} aria-describedby={`${ad}-ek`} />
      ) : (
        <input id={ad} name={ad} type={tip} defaultValue={deger} list={liste} min={min} max={max} aria-invalid={!!hatalar[ad]} aria-describedby={`${ad}-ek`} />
      )}
      <div id={`${ad}-ek`}>
        {yardim && <small>{yardim}</small>}
        {hatalar[ad] && <p className="panel-hata" role="alert">{hatalar[ad]}</p>}
      </div>
    </div>
  );
  const gorsel = (ad: string, etiket: string, deger: string) => (
    <div className="panel-alan">
      <label htmlFor={ad}>{etiket}</label>
      <MedyaSec site={site} name={ad} deger={deger} hatali={!!hatalar[ad]} onDegis={() => setDegisti(true)} />
      <div id={`${ad}-ek`}>{hatalar[ad] && <p className="panel-hata" role="alert">{hatalar[ad]}</p>}</div>
    </div>
  );
  const onay = (ad: string, etiket: string, isaretli: boolean) => (
    <label className="panel-onay">
      <input type="checkbox" name={ad} defaultChecked={isaretli} /> {etiket}
    </label>
  );
  const bolum = (baslik: string, ...cocuklar: ReactNode[]) => (
    <section className="panel-bolum">
      <h2>{baslik}</h2>
      <div className="panel-izgara">{cocuklar.map((c, i) => <Fragment key={i}>{c}</Fragment>)}</div>
    </section>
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
      {bolum("Kimlik", alan("ad", "Site adı", a.ad), alan("unvan", "Unvan", a.unvan))}
      {bolum(
        "İletişim",
        alan("telefon", "Telefon", a.telefon),
        alan("whatsapp", "WhatsApp", a.whatsapp, { yardim: "Boşsa WhatsApp düğmeleri gizlenir." }),
        alan("eposta", "E-posta", a.eposta),
        alan("kurum", "Kurum (muayene yeri)", a.kurum),
        alan("adres", "Adres", a.adres),
        alan("randevuUrl", "Randevu bağlantısı", a.randevuUrl, { yardim: "https://, tel:, mailto:, / ya da # ile başlamalı." }),
      )}
      {bolum(
        "Sosyal medya",
        alan("sosyal.instagram", "Instagram", a.sosyal.instagram),
        alan("sosyal.tiktok", "TikTok", a.sosyal.tiktok),
        alan("sosyal.youtube", "YouTube", a.sosyal.youtube),
      )}
      {bolum(
        "Ana sayfa girişi (hero)",
        alan("hero.ust", "Üst yazı", a.hero.ust),
        alan("hero.baslik", "Başlık", a.hero.baslik),
        alan("hero.vurgu", "Vurgulu kısım", a.hero.vurgu, { yardim: "Başlığın yanında vurgulu yazılır." }),
        alan("hero.alt", "Alt metin", a.hero.alt, { uzun: true }),
        alan("hero.deneyim.deger", "Deneyim değeri", a.hero.deneyim.deger),
        alan("hero.deneyim.etiket", "Deneyim etiketi", a.hero.deneyim.etiket),
      )}
      {bolum("Görseller", gorsel("portre", "Portre (ana sayfa girişi)", a.portre), gorsel("foto", "Hakkımda fotoğrafı", a.foto))}
      <section className="panel-bolum">
        <h2>Öne çıkan kutular</h2>
        {a.oneCikan.map((o, i) => (
          <div className="panel-izgara panel-satir" key={i}>
            {alan(`oneCikan.${i}.no`, "No", o.no)}
            {alan(`oneCikan.${i}.baslik`, "Başlık", o.baslik)}
            {alan(`oneCikan.${i}.alt`, "Alt metin", o.alt)}
            {alan(`oneCikan.${i}.hedef`, "Hedef bağlantı", o.hedef, { yardim: "Örn. /tedaviler/burun-estetigi ya da #hizmetler" })}
          </div>
        ))}
      </section>
      <section className="panel-bolum">
        <h2>Footer</h2>
        <p>Hizmetler sütunu. Tedavi adresi (slug) boşsa bağlantı hizmetler bölümüne gider ve etiket gerekir; doluysa yayındaki tedaviye bağlanır, etiket boşsa tedavinin adı yazılır.</p>
        <datalist id="tedavi-sluglari">
          {tedaviler.map((t) => <option key={t.slug} value={t.slug}>{t.ad}</option>)}
        </datalist>
        {satirlar.map((s, i) => (
          <div className="panel-izgara panel-satir" key={s.id}>
            {alan(`footerHizmetler.${i}.slug`, "Tedavi adresi (slug)", s.slug, { liste: "tedavi-sluglari" })}
            {alan(`footerHizmetler.${i}.etiket`, "Etiket", s.etiket)}
            {onay(`footerHizmetler.${i}.populer`, "Popüler rozeti", s.populer)}
            <button
              type="button"
              onClick={() => {
                setSatirlar((l) => l.filter((x) => x.id !== s.id));
                setDegisti(true);
              }}
            >
              Satırı kaldır
            </button>
          </div>
        ))}
        <button
          type="button"
          onClick={() => {
            setSatirlar((l) => [...l, { id: sonId.current++, slug: "", etiket: "", populer: false }]);
            setDegisti(true);
          }}
        >
          Satır ekle
        </button>
        <div className="panel-izgara">{alan("footerUyari", "Uyarı metni", a.footerUyari, { uzun: true, yardim: "Zorunlu; her sayfanın altında görünür." })}</div>
      </section>
      {bolum(
        "Sayfa metinleri",
        alan("metin.slogan.0", "Slogan: başlangıç", m.slogan[0], { yardim: "Baştaki ve sondaki boşluklar korunur." }),
        alan("metin.slogan.1", "Slogan: vurgulu kelime", m.slogan[1]),
        alan("metin.slogan.2", "Slogan: son", m.slogan[2], { yardim: "Baştaki ve sondaki boşluklar korunur." }),
        alan("metin.footerEk", "Footer açıklamasına ek cümle", m.footerEk),
        alan("metin.menuOne.baslik", "Menü öne çıkan kutu: başlık", m.menuOne.baslik),
        alan("metin.menuOne.metin", "Menü öne çıkan kutu: metin", m.menuOne.metin, { uzun: true }),
        alan("metin.hizmetAlt", "Hizmetler alt metni", m.hizmetAlt, { uzun: true, yardim: "{k} = başlık sayısı (yazıyla), {n} = tedavi sayısı" }),
        alan("metin.birim.varsayilan", "Tedavi sayacı birimi", m.birim.varsayilan, { yardim: "Kartta \"16 tedavi\" gibi görünür." }),
        alan("metin.hizmetSon.vurgu", "Hizmetler sonu: vurgu", m.hizmetSon.vurgu),
        alan("metin.hizmetSon.metin", "Hizmetler sonu: metin", m.hizmetSon.metin, { uzun: true }),
        alan("metin.hizmetSon.buton", "Hizmetler sonu: düğme", m.hizmetSon.buton),
        alan("metin.plan", "İletişim: \"size uygun … planı\"", m.plan),
        alan("metin.talep", "Tedavi sayfası talep düğmesi", m.talep),
        alan("metin.hakkimdaIkinci.metin", "Hakkımda ikinci düğme: metin", m.hakkimdaIkinci.metin),
        alan("metin.hakkimdaIkinci.href", "Hakkımda ikinci düğme: bağlantı", m.hakkimdaIkinci.href),
        onay("metin.hakkimdaIkinci.dis", "İkinci düğme yeni sekmede açılsın", !!m.hakkimdaIkinci.dis),
      )}
      {bolum(
        "KVKK",
        alan("kvkk.sorumlu", "Veri sorumlusu", a.kvkk.sorumlu),
        alan("kvkk.adres", "Adres", a.kvkk.adres),
        alan("kvkk.eposta", "E-posta", a.kvkk.eposta),
      )}
      {bolum("SEO", alan("seo.baslik", "Başlık", a.seo.baslik), alan("seo.aciklama", "Açıklama", a.seo.aciklama, { uzun: true }))}
      {bolum(
        "Bildirim e-postaları",
        alan("bildirimEpostalari", "Yeni talepte haber verilecek adresler", a.bildirimEpostalari.join(", "), { yardim: "Virgülle ayırın; boşsa bildirim gönderilmez." }),
      )}
      {bolum(
        "Talep saklama",
        alan("talepSaklamaAy", "Talepler kaç ay saklansın?", String(a.talepSaklamaAy), { tip: "number", min: 1, max: 60, yardim: "1 ile 60 arası." }),
      )}
      {bolum("Bakım modu", onay("bakim", "Siteyi bakım moduna al (ziyaretçiler bakım sayfasını görür)", a.bakim))}

      <div className="panel-kayit">
        <button type="submit" disabled={bekliyor}>Kaydet</button>
        {durum?.ok && !degisti && <p role="status" className="panel-tamam">Kaydedildi.</p>}
        {durum && !durum.ok && (
          <p role="alert" className="panel-hata">{hatalar.form ?? "Kaydedilmedi: işaretli alanlardaki hataları düzeltin."}</p>
        )}
      </div>
    </form>
  );
}
