"use client";

import Link from "next/link";
import { startTransition, useActionState, useState, type ReactNode } from "react";
import { kayitHatasi } from "@/components/panel/kayitHatasi";
import { ListeAlani } from "@/components/panel/ListeAlani";
import type { OzgecmisVeri } from "@/db/schema";
import { hakkimdaKaydet, type HakkimdaSonuc } from "./actions";

type Props = { site: string; veri: OzgecmisVeri };
type Secenek = { uzun?: boolean; yardim?: ReactNode; satir?: number };

/** Tek form, iki bölüm: ana sayfadaki "Hakkımda" bölümü (özgeçmişin kendisi) ve /hakkimda sayfası (özgeçmiş.sayfa). Alan adları OzgecmisVeri yolunu izler; sayfa alanları "sayfa." önekli. */
export function HakkimdaFormu({ site, veri: v }: Props) {
  // AyarFormu'daki gibi onSubmit + startTransition: hatalı gönderimde yazılanlar kaybolmaz
  const [durum, kaydet, bekliyor] = useActionState<HakkimdaSonuc | null, FormData>((_, f) => hakkimdaKaydet(site, f).catch(kayitHatasi), null);
  const [degisti, setDegisti] = useState(false);
  const hatalar = durum && !durum.ok ? durum.hatalar : {};
  const degis = () => setDegisti(true);
  const s = v.sayfa;

  const hataMetni = (ad: string) => hatalar[ad] && <p className="panel-hata" role="alert">{hatalar[ad]}</p>;
  const alan = (ad: string, etiket: string, deger: string, { uzun, yardim, satir = 3 }: Secenek = {}) => (
    <div className="panel-alan">
      <label htmlFor={ad}>{etiket}</label>
      {uzun ? (
        <textarea id={ad} name={ad} defaultValue={deger} rows={satir} aria-invalid={!!hatalar[ad]} aria-describedby={`${ad}-ek`} />
      ) : (
        <input id={ad} name={ad} defaultValue={deger} aria-invalid={!!hatalar[ad]} aria-describedby={`${ad}-ek`} />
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
  const bolum = (baslik: string, ...cocuklar: ReactNode[]) => (
    <section className="panel-bolum">
      <h3>{baslik}</h3>
      {cocuklar.map((c, i) => <div className="panel-izgara" key={i}>{c}</div>)}
    </section>
  );
  const metinler = (ad: string, baslik: string, liste: string[], etiket: string) => (
    <ListeAlani ad={ad} baslik={baslik} satirlar={liste} yeni="" onDegis={degis} alan={(on, d, i) => alan(on, `${etiket} ${i + 1}`, d)} />
  );
  const donem = (ad: string, baslik: string, liste: OzgecmisVeri["egitim"]) => (
    <ListeAlani
      ad={ad}
      baslik={baslik}
      satirlar={liste}
      yeni={{ yil: "", baslik: "", guncel: false }}
      onDegis={degis}
      alan={(on, k) => (
        <>
          {alan(`${on}.yil`, "Yıl / not", k.yil, { yardim: "Örn. 2018–2019, Bugün, Uzmanlık · 2023" })}
          {alan(`${on}.baslik`, "Başlık", k.baslik)}
          {onay(`${on}.guncel`, "Güncel (vurgulu görünür)", k.guncel)}
        </>
      )}
    />
  );

  return (
    <form
      className="panel-form"
      onChange={degis}
      onSubmit={(e) => {
        e.preventDefault();
        setDegisti(false);
        const f = new FormData(e.currentTarget);
        startTransition(() => kaydet(f));
      }}
    >
      <h2>Ana sayfa bölümü</h2>
      <p>
        Ana sayfadaki “Hakkımda” bölümü. Fotoğraf ve ikinci düğme <Link href={`/panel/${site}/ayarlar`}>Site ayarları</Link> sayfasından değiştirilir.
      </p>
      {bolum("Tanıtım", alan("tanitim", "Tanıtım metni", v.tanitim, { uzun: true, satir: 5 }))}
      <section className="panel-bolum">
        <h3>Eğitim ve çalışma hayatı</h3>
        {donem("egitim", "Eğitim", v.egitim)}
        {donem("calisma", "Çalışma hayatı", v.calisma)}
      </section>
      <section className="panel-bolum">
        <h3>Diller ve sertifikalar</h3>
        {metinler("diller", "Diller", v.diller, "Dil")}
        {metinler("sertifikalar", "Sertifikalar", v.sertifikalar, "Sertifika")}
        <small>Sertifikalar ana sayfada şimdilik gösterilmez; Hakkımda sayfasının sertifika listesi aşağıda ayrıdır.</small>
      </section>

      <h2>Hakkımda sayfası</h2>
      {s ? (
        <>
          <p>/hakkimda sayfası. Boş bırakılan listeler sayfada hiç görünmez; sonraki bölümlerin numaraları buna göre kayar.</p>
          {bolum(
            "Sayfa başlığı",
            <>
              {alan("sayfa.ust", "Üst yazı", s.ust)}
              {alan("sayfa.baslik", "Başlık", s.baslik, { yardim: "Zorunlu." })}
              {alan("sayfa.vurgu", "Başlığın vurgulu kısmı", s.vurgu)}
            </>,
            alan("sayfa.lead", "Kısa açıklama", s.lead, { uzun: true }),
          )}
          {bolum(
            "Profil kartı",
            <>
              {alan("sayfa.rozet", "Rozet", s.rozet)}
              {alan("sayfa.rol", "Unvan / rol", s.rol)}
              {onay("sayfa.eposta", "Kartta e-posta bağlantısı göster (Site ayarlarındaki e-posta)", s.eposta)}
            </>,
          )}
          <ListeAlani
            ad="sayfa.bilgiler"
            baslik="Kart bilgileri (etiket / değer)"
            satirlar={s.bilgiler}
            yeni={{ etiket: "", deger: "" }}
            onDegis={degis}
            alan={(on, b) => (
              <>
                {alan(`${on}.etiket`, "Etiket", b.etiket)}
                {alan(`${on}.deger`, "Değer", b.deger)}
              </>
            )}
          />
          {bolum(
            "Özgeçmiş metni",
            alan("sayfa.bio", "Özgeçmiş", s.bio, {
              uzun: true,
              satir: 8,
              yardim: (
                <>
                  Kalın için <code>{"<strong>metin</strong>"}</code> yazın; başka etiketler kaydedilirken silinir.
                </>
              ),
            }),
          )}
          <ListeAlani
            ad="sayfa.egitim"
            baslik="Eğitim"
            satirlar={s.egitim}
            yeni={{ baslik: "", alt: "", etiket: "" }}
            onDegis={degis}
            alan={(on, e) => (
              <>
                {alan(`${on}.baslik`, "Kurum", e.baslik)}
                {alan(`${on}.alt`, "Alt satır", e.alt)}
                {alan(`${on}.etiket`, "Etiket", e.etiket, { yardim: "Örn. Lisans, Uzmanlık" })}
              </>
            )}
          />
          <ListeAlani
            ad="sayfa.deneyim"
            baslik="İş deneyimi"
            satirlar={s.deneyim}
            yeni={{ rol: "", yer: "", yil: "", guncel: false }}
            onDegis={degis}
            alan={(on, d) => (
              <>
                {alan(`${on}.rol`, "Rol", d.rol)}
                {alan(`${on}.yer`, "Yer", d.yer)}
                {alan(`${on}.yil`, "Yıl / not", d.yil, { yardim: "Örn. 2019 — 2023, Günümüz" })}
                {onay(`${on}.guncel`, "Güncel (vurgulu görünür)", d.guncel)}
              </>
            )}
          />
          {bolum("İlgi alanları", alan("sayfa.ilgi.baslik", "Bölüm başlığı", s.ilgi.baslik, { yardim: "Örn. Uzmanlık Alanları, Mesleki İlgi Alanları" }))}
          {metinler("sayfa.ilgi.liste", "İlgi alanları listesi", s.ilgi.liste, "Madde")}
          <ListeAlani
            ad="sayfa.sertifikalar"
            baslik="Sertifikalar ve kurslar"
            satirlar={s.sertifikalar}
            yeni={{ ad: "", yil: "" }}
            onDegis={degis}
            alan={(on, c) => (
              <>
                {alan(`${on}.ad`, "Ad", c.ad)}
                {alan(`${on}.yil`, "Yıl", c.yil)}
              </>
            )}
          />
          <ListeAlani
            ad="sayfa.yayinlar"
            baslik="Yayınlar"
            satirlar={s.yayinlar}
            yeni={{ baslik: "", kunye: "", url: "" }}
            onDegis={degis}
            alan={(on, y) => (
              <>
                {alan(`${on}.baslik`, "Başlık", y.baslik)}
                {alan(`${on}.kunye`, "Künye", y.kunye, { yardim: "Örn. dergi adı · cilt, yıl" })}
                {alan(`${on}.url`, "Bağlantı", y.url, { yardim: "https://, tel:, mailto:, / ya da # ile başlamalı." })}
              </>
            )}
          />
          {metinler("sayfa.diller", "Yabancı diller (Türkçe hariç)", s.diller, "Dil")}
          {bolum("Sayfa sonu (CTA bandı)", alan("sayfa.cta", "Bant metni", s.cta, { uzun: true }))}
          {bolum(
            "SEO",
            <>
              {alan("sayfa.seo.baslik", "Başlık", s.seo.baslik, { yardim: "Boşsa “Hakkımda | <site adı>”." })}
              {alan("sayfa.seo.aciklama", "Açıklama", s.seo.aciklama, { uzun: true })}
            </>,
          )}
        </>
      ) : (
        <p>Bu site için Hakkımda sayfası kaydı yok; sayfa yayında değil.</p>
      )}

      <div className="panel-kayit">
        <button type="submit" disabled={bekliyor}>Kaydet</button>
        {durum?.ok && !degisti && <p role="status" className="panel-tamam">Kaydedildi.</p>}
        {durum && !durum.ok && <p role="alert" className="panel-hata">{hatalar.form ?? "Kaydedilmedi: işaretli alanlardaki hataları düzeltin."}</p>}
      </div>
    </form>
  );
}
