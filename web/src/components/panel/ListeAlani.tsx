"use client";

import { useRef, useState, type ReactNode } from "react";

type Props<T> = {
  /** Alan adı öneki: satır i'nin alanları `${ad}.${i}` ya da `${ad}.${i}.<alan>` adını alır (sunucu: satirNolari). */
  ad: string;
  baslik: string;
  satirlar: T[];
  /** "Satır ekle" ile eklenen boş satır. */
  yeni: T;
  /** Satırın alanları; `onEk` = `${ad}.${i}` (sıra değişince adlar yeni konuma göre yazılır). */
  alan: (onEk: string, deger: T, i: number) => ReactNode;
  onDegis?: () => void;
};

/** Tekrar eden alan: satır ekle / sil / yukarı-aşağı taşı. Alanlar kontrolsüzdür (defaultValue); taşıma girilen değerleri korur. */
export function ListeAlani<T>({ ad, baslik, satirlar: ilk, yeni, alan, onDegis }: Props<T>) {
  const sonId = useRef(ilk.length);
  const [satirlar, setSatirlar] = useState(() => ilk.map((deger, id) => ({ id, deger })));
  const degistir = (f: (l: typeof satirlar) => typeof satirlar) => {
    setSatirlar(f);
    onDegis?.();
  };
  const tasi = (i: number, j: number) =>
    degistir((l) => {
      const y = [...l];
      y.splice(j, 0, ...y.splice(i, 1));
      return y;
    });

  return (
    <fieldset className="panel-liste-alani">
      <legend>{baslik}</legend>
      {satirlar.map((s, i) => (
        <div className="panel-liste-satir" key={s.id}>
          <span className="panel-liste-no" aria-hidden="true">{i + 1}</span>
          <div className="panel-liste-alanlar">{alan(`${ad}.${i}`, s.deger, i)}</div>
          <span className="panel-sirala-dugmeler">
            <button type="button" disabled={i === 0} onClick={() => tasi(i, i - 1)} aria-label={`${baslik}: ${i + 1}. satırı yukarı taşı`}>↑</button>
            <button type="button" disabled={i === satirlar.length - 1} onClick={() => tasi(i, i + 1)} aria-label={`${baslik}: ${i + 1}. satırı aşağı taşı`}>↓</button>
            <button type="button" onClick={() => degistir((l) => l.filter((x) => x.id !== s.id))} aria-label={`${baslik}: ${i + 1}. satırı kaldır`} className="panel-liste-kaldir">Kaldır</button>
          </span>
        </div>
      ))}
      <button type="button" className="panel-liste-ekle" onClick={() => degistir((l) => [...l, { id: sonId.current++, deger: yeni }])}>+ Satır ekle</button>
    </fieldset>
  );
}
