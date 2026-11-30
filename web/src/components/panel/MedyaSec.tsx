"use client";
/* eslint-disable @next/next/no-img-element -- panel önizlemesi: dosyalar zaten WebP ve ≤ 2000 px, next/image optimizasyonu gereksiz */

import { useRef, useState, useTransition, type TransitionStartFunction } from "react";
import { medyaListe, type MedyaOge } from "@/app/panel/(korumali)/[site]/medya/actions";
import type { MedyaSonuc } from "@/lib/medya";

const MAKS = 8 * 1024 * 1024; // lib/medya.ts MEDYA_MAKS_BAYT (sunucu yine denetler)

/** Medya sayfası da kullanır. Dosya /api/panel/medya route'una gider (Server Action'ın 1 MB gövde sınırına takılmasın). Büyük dosya hiç gönderilmeden reddedilir. */
export function yukle(site: string, dosya: File, setHata: (h: string) => void, basla: TransitionStartFunction, bitti: (url: string) => void) {
  setHata("");
  if (dosya.size > MAKS) return setHata("Dosya en fazla 8 MB olabilir.");
  const f = new FormData();
  f.set("dosya", dosya);
  basla(async () => {
    try {
      const res = await fetch(`/api/panel/medya?site=${encodeURIComponent(site)}`, { method: "POST", body: f });
      const r: MedyaSonuc = await res.json(); // 401/404/413 da { ok:false, hata } döner
      if (r.ok) bitti(r.medya.url);
      else setHata(r.hata);
    } catch {
      setHata("Yükleme başarısız oldu; bağlantınızı kontrol edip yeniden deneyin.");
    }
  });
}

type Props = { site: string; name: string; deger: string; hatali?: boolean; onDegis?: (url: string) => void };

/**
 * Bir form içinde görsel alanı: önizleme + site medyasından seçim + yükleme. Seçilen görselin adresini `name` alanına yazar
 * (adres elle de girilebilir). Kendi <form>'u yoktur; dosya girdisinin adı yok, üst form gönderilince dosya gitmez.
 */
export function MedyaSec({ site, name, deger, hatali, onDegis }: Props) {
  const [url, setUrl] = useState(deger);
  const [liste, setListe] = useState<MedyaOge[] | null>(null);
  const [hata, setHata] = useState("");
  const [bekliyor, basla] = useTransition();
  const dosyaRef = useRef<HTMLInputElement>(null);

  const sec = (u: string) => {
    setUrl(u);
    setListe(null);
    onDegis?.(u); // seçilen adres (Editor görseli imlece ekler); form yalnız "değişti" der
  };

  return (
    <div className="panel-medya-sec">
      {url ? <img src={url} alt="Seçili görselin önizlemesi" className="panel-onizleme" /> : <p className="panel-onizleme">Görsel seçilmedi.</p>}
      <input id={name} name={name} value={url} onChange={(e) => setUrl(e.target.value)} aria-invalid={hatali} aria-describedby={`${name}-ek`} />
      <div className="panel-medya-dugmeler">
        <button type="button" disabled={bekliyor} onClick={() => (liste ? setListe(null) : basla(async () => {
                    setHata("");
                    await medyaListe(site).then(setListe, () => setHata("Görseller alınamadı; bağlantınızı kontrol edip yeniden deneyin."));
                  }))}>
          {liste ? "Seçimi kapat" : "Medyadan seç"}
        </button>
        <button type="button" disabled={bekliyor} onClick={() => dosyaRef.current?.click()}>Yükle</button>
        <input
          ref={dosyaRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          hidden
          onChange={(e) => {
            const dosya = e.target.files?.[0];
            e.target.value = "";
            if (dosya) yukle(site, dosya, setHata, basla, sec);
          }}
        />
      </div>
      {bekliyor && <p role="status">Yükleniyor…</p>}
      {hata && <p role="alert" className="panel-hata">{hata}</p>}
      {liste &&
        (liste.length ? (
          <ul className="panel-medya-izgara panel-medya-secim">
            {liste.map((m) => (
              <li key={m.id}>
                <button type="button" onClick={() => sec(m.url)} aria-pressed={m.url === url}>
                  <img src={m.url} alt={m.alt ?? m.ad} loading="lazy" />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p>Bu sitenin medyasında görsel yok; “Yükle” ile ekleyin.</p>
        ))}
    </div>
  );
}
