"use client";
/* eslint-disable @next/next/no-img-element -- panel önizlemesi: dosyalar zaten WebP ve ≤ 2000 px, next/image optimizasyonu gereksiz */

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { yukle } from "@/components/panel/MedyaSec";
import { medyaAltKaydet, medyaKaldir, type MedyaOge } from "./actions";

export function MedyaYonet({ site, ogeler }: { site: string; ogeler: MedyaOge[] }) {
  const router = useRouter();
  const [hata, setHata] = useState("");
  const [bekliyor, basla] = useTransition();
  const dosyaRef = useRef<HTMLInputElement>(null);

  return (
    <>
      <div className="panel-medya-dugmeler">
        <button type="button" disabled={bekliyor} onClick={() => dosyaRef.current?.click()}>Görsel yükle</button>
        <input
          ref={dosyaRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          hidden
          onChange={(e) => {
            const dosya = e.target.files?.[0];
            e.target.value = "";
            if (dosya) yukle(site, dosya, setHata, basla, () => router.refresh());
          }}
        />
        <small>JPG, PNG ya da WebP; en fazla 8 MB. WebP&apos;ye çevrilir, uzun kenarı en fazla 2000 px olur.</small>
      </div>
      {bekliyor && <p role="status">Yükleniyor…</p>}
      {hata && <p role="alert" className="panel-hata">{hata}</p>}
      {ogeler.length ? (
        <ul className="panel-medya-izgara">
          {ogeler.map((m) => <MedyaKart key={m.id} site={site} m={m} />)}
        </ul>
      ) : (
        <p>Henüz görsel yok.</p>
      )}
    </>
  );
}

function MedyaKart({ site, m }: { site: string; m: MedyaOge }) {
  const router = useRouter();
  const [alt, setAlt] = useState(m.alt ?? "");
  const [mesaj, setMesaj] = useState("");
  const [bekliyor, basla] = useTransition();
  const hataSonuc = (hata: string) => () => ({ ok: false as const, hata: `${hata}; bağlantınızı kontrol edip yeniden deneyin.` });
  const sonuc = (r: { ok: true } | { ok: false; hata: string }, tamam: string) => {
    setMesaj(r.ok ? tamam : r.hata);
    if (r.ok) router.refresh();
  };
  const tamUrl = () => new URL(m.url, location.href).href;

  return (
    <li className="panel-medya-kart">
      <img src={m.url} alt={m.alt ?? ""} loading="lazy" />
      <p title={m.ad}>{m.ad}{m.genislik && m.yukseklik ? ` · ${m.genislik}×${m.yukseklik}` : ""}</p>
      <label>
        Adres
        <input readOnly value={m.url} onFocus={(e) => e.target.select()} />
      </label>
      <button type="button" onClick={() => navigator.clipboard.writeText(tamUrl()).then(() => setMesaj("Adres kopyalandı."), () => setMesaj("Kopyalanamadı; adresi elle seçin."))}>
        Adresi kopyala
      </button>
      <label>
        Alt metin
        <input value={alt} maxLength={300} onChange={(e) => setAlt(e.target.value)} />
      </label>
      <div className="panel-medya-dugmeler">
        <button type="button" disabled={bekliyor} onClick={() => basla(async () => sonuc(await medyaAltKaydet(site, m.id, alt).catch(hataSonuc("Kaydedilemedi")), "Alt metin kaydedildi."))}>
          Alt metni kaydet
        </button>
        <button
          type="button"
          disabled={bekliyor}
          onClick={() => {
            if (confirm(`"${m.ad}" silinsin mi? Bu işlem geri alınamaz.`)) basla(async () => sonuc(await medyaKaldir(site, m.id).catch(hataSonuc("Silinemedi")), "Silindi."));
          }}
        >
          Sil
        </button>
      </div>
      {mesaj && <p role="status">{mesaj}</p>}
    </li>
  );
}
