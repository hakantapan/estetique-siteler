"use client";
/* eslint-disable @next/next/no-img-element -- panel önizlemesi: dosyalar zaten WebP ve ≤ 2000 px, next/image optimizasyonu gereksiz */

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { yukle } from "@/components/panel/MedyaSec";
import { medyaAltKaydet, medyaKaldir, type MedyaOge } from "./actions";

type Filtre = "tumu" | "eksik";
const gun = (iso: string) => new Date(iso).toLocaleDateString("tr-TR", { timeZone: "Europe/Istanbul", day: "numeric", month: "short", year: "numeric" });

export function MedyaYonet({ site, ogeler }: { site: string; ogeler: MedyaOge[] }) {
  const router = useRouter();
  const [hata, setHata] = useState("");
  const [bekliyor, basla] = useTransition();
  const [surukle, setSurukle] = useState(false);
  const [ara, setAra] = useState("");
  const [filtre, setFiltre] = useState<Filtre>("tumu");
  const dosyaRef = useRef<HTMLInputElement>(null);

  const gonder = (dosya?: File) => dosya && yukle(site, dosya, setHata, basla, () => router.refresh());
  const eksik = ogeler.filter((m) => !m.alt).length;
  const q = ara.trim().toLocaleLowerCase("tr");
  const gorunen = ogeler.filter((m) => (filtre === "tumu" || !m.alt) && (!q || `${m.ad} ${m.alt ?? ""}`.toLocaleLowerCase("tr").includes(q)));
  const kartlar = [
    { ad: "Toplam görsel", deger: ogeler.length, alt: "Bu sitede yüklü" },
    { ad: "Alt metni olan", deger: ogeler.length - eksik, alt: "Erişilebilir ve SEO uyumlu" },
    { ad: "Alt metni eksik", deger: eksik, alt: eksik ? "Tamamlaman önerilir" : "Hepsi tamam" },
    { ad: "Son yükleme", deger: ogeler[0] ? gun(ogeler[0].tarih) : "—", alt: ogeler[0]?.ad ?? "Henüz yok" },
  ];

  return (
    <>
      <div className="panel-baslik">
        <h1>Medya</h1>
        <button type="button" className="pano-ana-dugme" disabled={bekliyor} onClick={() => dosyaRef.current?.click()}>
          <span>+</span> Görsel yükle
        </button>
      </div>
      <input ref={dosyaRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => { const d = e.target.files?.[0]; e.target.value = ""; gonder(d); }} />

      <div className="pano-kartlar mdy-kartlar">
        {kartlar.map((k) => (
          <div key={k.ad} className="pano-kart">
            <span className="pano-kart-ad">{k.ad}</span>
            <div className="pano-kart-deger">{k.deger}</div>
            <div className="pano-kart-alt" title={k.alt}>{k.alt}</div>
          </div>
        ))}
      </div>

      <button
        type="button"
        className={`mdy-birak${surukle ? " mdy-birak--aktif" : ""}`}
        disabled={bekliyor}
        onClick={() => dosyaRef.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setSurukle(true); }}
        onDragLeave={() => setSurukle(false)}
        onDrop={(e) => { e.preventDefault(); setSurukle(false); gonder(e.dataTransfer.files[0]); }}
      >
        <span className="mdy-birak-ikon" aria-hidden>↑</span>
        <strong>{bekliyor ? "Yükleniyor…" : "Görseli buraya sürükle ya da tıklayıp seç"}</strong>
        <small>JPG, PNG ya da WebP · en fazla 8 MB · WebP&apos;ye çevrilir, uzun kenarı en fazla 2000 px olur</small>
      </button>
      {hata && <p role="alert" className="panel-hata">{hata}</p>}

      <section className="panel-bolum">
        <div className="pano-blok-ust mdy-arac">
          <h2>Görseller <span className="tdv-sayi">{gorunen.length}</span></h2>
          <div className="mdy-arac-sag">
            <div className="panel-sekmeler mdy-sekmeler" role="group" aria-label="Filtre">
              <button type="button" aria-pressed={filtre === "tumu"} onClick={() => setFiltre("tumu")}>Tümü</button>
              <button type="button" aria-pressed={filtre === "eksik"} onClick={() => setFiltre("eksik")}>Alt metni eksik ({eksik})</button>
            </div>
            <input type="search" className="mdy-ara" placeholder="Ada ya da alt metne göre ara" value={ara} onChange={(e) => setAra(e.target.value)} aria-label="Görsellerde ara" />
          </div>
        </div>
        {gorunen.length ? (
          <ul className="mdy-izgara">
            {gorunen.map((m) => <MedyaKart key={m.id} site={site} m={m} />)}
          </ul>
        ) : (
          <p className="pano-bos">{ogeler.length ? "Bu filtreye uyan görsel yok." : "Henüz görsel yok. Yukarıdaki alana bir görsel bırak."}</p>
        )}
      </section>
    </>
  );
}

function MedyaKart({ site, m }: { site: string; m: MedyaOge }) {
  const router = useRouter();
  const [alt, setAlt] = useState(m.alt ?? "");
  const [mesaj, setMesaj] = useState("");
  const [bekliyor, basla] = useTransition();
  const degisti = alt.trim() !== (m.alt ?? "");
  const hataSonuc = (hata: string) => () => ({ ok: false as const, hata: `${hata}; bağlantınızı kontrol edip yeniden deneyin.` });
  const sonuc = (r: { ok: true } | { ok: false; hata: string }, tamam: string) => {
    setMesaj(r.ok ? tamam : r.hata);
    if (r.ok) router.refresh();
  };
  const kaydet = () => basla(async () => sonuc(await medyaAltKaydet(site, m.id, alt).catch(hataSonuc("Kaydedilemedi")), "Alt metin kaydedildi."));

  return (
    <li className="mdy-kart">
      <a className="mdy-gorsel" href={m.url} target="_blank" rel="noopener" title="Tam boyutta aç">
        <img src={m.url} alt={m.alt ?? ""} loading="lazy" />
        {!m.alt && <span className="mdy-rozet">Alt metin yok</span>}
      </a>
      <div className="mdy-govde">
        <p className="mdy-ad" title={m.ad}>{m.ad}</p>
        <p className="mdy-bilgi">{m.genislik && m.yukseklik ? `${m.genislik}×${m.yukseklik} px · ` : ""}{gun(m.tarih)}</p>
        <label className="mdy-alt">
          <span>Alt metin</span>
          <input
            value={alt}
            maxLength={300}
            placeholder="Görseli kısaca anlat"
            onChange={(e) => { setAlt(e.target.value); setMesaj(""); }}
            onKeyDown={(e) => { if (e.key === "Enter" && degisti) kaydet(); }}
          />
        </label>
        <div className="tdv-eylem mdy-eylem">
          {degisti && <button type="button" className="tdv-dugme mdy-kaydet" disabled={bekliyor} onClick={kaydet}>Kaydet</button>}
          <button
            type="button"
            className="tdv-dugme"
            onClick={() => navigator.clipboard.writeText(new URL(m.url, location.href).href).then(() => setMesaj("Adres kopyalandı."), () => setMesaj("Kopyalanamadı."))}
          >
            Adresi kopyala
          </button>
          <span className="panel-sil">
            <button
              type="button"
              disabled={bekliyor}
              onClick={() => { if (confirm(`"${m.ad}" silinsin mi? Bu işlem geri alınamaz.`)) basla(async () => sonuc(await medyaKaldir(site, m.id).catch(hataSonuc("Silinemedi")), "Silindi.")); }}
            >
              Sil
            </button>
          </span>
        </div>
        {mesaj && <p role="status" className="mdy-mesaj">{mesaj}</p>}
      </div>
    </li>
  );
}
