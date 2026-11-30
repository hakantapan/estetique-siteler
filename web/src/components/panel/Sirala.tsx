"use client";

import { useRef, useState, useTransition, type ReactNode } from "react";
import { siraKaydet, type SiraTablo } from "@/lib/panel/sira";

type Oge = { id: number; ad: string; icerik: ReactNode };

/**
 * Sürükle-bırak (HTML5) ya da ↑/↓ düğmeleriyle sıralanan liste; her değişiklik hemen `siraKaydet` ile yazılır.
 * `ad` düğmelerin erişilebilir adında kullanılır; `icerik` satırda görünür (sunucuda çizilmiş olabilir).
 */
export function Sirala({ site, tablo, ogeler, etiket }: { site: string; tablo: SiraTablo; ogeler: Oge[]; etiket: string }) {
  // yalnız sıra yerelde tutulur; sayfa yenilenince silinen kayıt düşer, yeni kayıt sona eklenir
  const [sira, setSira] = useState(() => ogeler.map((o) => o.id));
  const [durum, setDurum] = useState("");
  const [bekliyor, basla] = useTransition();
  const surukle = useRef<number | null>(null);
  const harita = new Map(ogeler.map((o) => [o.id, o]));
  const liste = [...sira.filter((id) => harita.has(id)), ...ogeler.map((o) => o.id).filter((id) => !sira.includes(id))].map((id) => harita.get(id)!);

  const tasi = (kaynak: number, hedef: number) => {
    if (kaynak === hedef || hedef < 0 || hedef >= liste.length) return;
    const onceki = liste.map((o) => o.id);
    const yeni = [...onceki];
    yeni.splice(hedef, 0, ...yeni.splice(kaynak, 1));
    setSira(yeni);
    setDurum("");
    basla(async () => {
      const r = await siraKaydet(site, tablo, yeni).catch(() => ({ ok: false as const, hata: "Sıralama kaydedilemedi; bağlantınızı kontrol edin." }));
      if (r.ok) setDurum("Sıra kaydedildi.");
      else {
        setSira(onceki);
        setDurum(r.hata);
      }
    });
  };

  return (
    <div className="panel-sirala">
      <ol aria-label={etiket} aria-busy={bekliyor}>
        {liste.map((o, i) => (
          <li
            key={o.id}
            draggable
            onDragStart={(e) => {
              surukle.current = i;
              e.dataTransfer.effectAllowed = "move";
            }}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              if (surukle.current !== null) tasi(surukle.current, i);
              surukle.current = null;
            }}
          >
            <span className="panel-tutamak" aria-hidden="true">⋮⋮</span>
            <div className="panel-sirala-icerik">{o.icerik}</div>
            <span className="panel-sirala-dugmeler">
              <button type="button" disabled={bekliyor || i === 0} onClick={() => tasi(i, i - 1)} aria-label={`${o.ad}: yukarı taşı`}>↑</button>
              <button type="button" disabled={bekliyor || i === liste.length - 1} onClick={() => tasi(i, i + 1)} aria-label={`${o.ad}: aşağı taşı`}>↓</button>
            </span>
          </li>
        ))}
      </ol>
      <p role="status" className="panel-durum">{durum}</p>
    </div>
  );
}
