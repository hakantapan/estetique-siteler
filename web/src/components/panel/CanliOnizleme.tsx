"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import type { OnizlemeTur } from "@/app/panel/(korumali)/[site]/onizleme/actions";

type Cihaz = "masaustu" | "mobil";
const GENISLIK: Record<Cihaz, number> = { masaustu: 1280, mobil: 390 };
// Hakkımda sayfası kendi stil dosyasıyla (doktor.css'siz) ayrı çerçevede çizilir
const yolu = (site: string, tur: OnizlemeTur) => `/panel/${site}/onizleme/${tur === "hakkimda" ? "canli-hakkimda" : "canli"}`;

type Props = {
  site: string;
  /** Tek görünüm ya da seçilebilir görünümler (ilki açık gelir). */
  tur: OnizlemeTur | { tur: OnizlemeTur; ad: string }[];
  form: RefObject<HTMLFormElement | null>;
  /** Değiştikçe önizleme yeniden çizilir (sayaç ya da birleşik anahtar). */
  surum: number | string;
  /** Formda olmayan, taslağa eklenecek alanlar (ör. düzenlenen kaydın id'si). */
  ek?: Record<string, string>;
};

/**
 * Formun yanında sitedeki sayfanın canlı önizlemesi. Çerçeve aynı kökenden açılır; taslak postMessage ile gider,
 * çizim sunucuda sitedeki bileşenlerle yapılır. Çerçeve gerçek cihaz genişliğinde çizilip kutuya sığacak kadar küçültülür.
 */
export function CanliOnizleme({ site, tur, form, surum, ek }: Props) {
  const secenekler = Array.isArray(tur) ? tur : null;
  const [secili, setSecili] = useState<OnizlemeTur>(secenekler ? secenekler[0].tur : (tur as OnizlemeTur));
  const cerceve = useRef<HTMLIFrameElement>(null);
  const kutu = useRef<HTMLDivElement>(null);
  const [cihaz, setCihaz] = useState<Cihaz>("masaustu");
  const [olcu, setOlcu] = useState({ g: 0, y: 0 });
  const hazir = useRef(false);
  const src = yolu(site, secili);

  const gonder = () => {
    const f = form.current;
    const w = cerceve.current?.contentWindow;
    if (!f || !w || !hazir.current) return;
    const alanlar = [...new FormData(f)].filter((x): x is [string, string] => typeof x[1] === "string");
    if (ek) alanlar.push(...Object.entries(ek));
    w.postMessage({ tip: "onizleme", tur: secili, alanlar }, location.origin);
  };
  const gonderRef = useRef(gonder);
  useEffect(() => { gonderRef.current = gonder; });

  // yazarken her tuşta değil, 400 ms durunca
  useEffect(() => {
    const z = setTimeout(() => gonderRef.current(), 400);
    return () => clearTimeout(z);
  }, [surum]);
  // görünüm değişti: aynı çerçeveyse hemen yeniden çiz (farklıysa çerçeve yeniden yüklenip "hazir" der)
  useEffect(() => { gonderRef.current(); }, [secili]);
  useEffect(() => { hazir.current = false; }, [src]);

  useEffect(() => {
    const al = (e: MessageEvent) => {
      if (e.origin === location.origin && e.source === cerceve.current?.contentWindow && e.data?.tip === "hazir") {
        hazir.current = true;
        gonderRef.current();
      }
    };
    addEventListener("message", al);
    return () => removeEventListener("message", al);
  }, []);

  useEffect(() => {
    const k = kutu.current;
    if (!k) return;
    const r = new ResizeObserver(([e]) => setOlcu({ g: e.contentRect.width, y: e.contentRect.height }));
    r.observe(k);
    return () => r.disconnect();
  }, []);

  const w = GENISLIK[cihaz];
  const olcek = olcu.g ? Math.min(1, olcu.g / w) : 0;
  const dugmeler = <T extends string>(liste: readonly (readonly [T, string])[], deger: T, sec: (v: T) => void, etiket: string) => (
    <div className="onz-cihaz" role="group" aria-label={etiket}>
      {liste.map(([v, ad]) => (
        <button key={v} type="button" aria-pressed={deger === v} className={deger === v ? "aktif" : undefined} onClick={() => sec(v)}>{ad}</button>
      ))}
    </div>
  );
  return (
    <aside className="onz" aria-label="Canlı önizleme">
      <div className="onz-ust">
        <h2>Canlı önizleme</h2>
        {dugmeler([["masaustu", "Masaüstü"], ["mobil", "Mobil"]] as const, cihaz, setCihaz, "Cihaz")}
      </div>
      {secenekler && dugmeler(secenekler.map((x) => [x.tur, x.ad] as const), secili, setSecili, "Görünüm")}
      <div className="onz-kutu" ref={kutu}>
        <iframe
          key={src}
          ref={cerceve}
          title="Sayfa önizlemesi"
          src={src}
          style={{ width: w, height: olcek ? olcu.y / olcek : "100%", transform: `scale(${olcek || 1})`, left: Math.max(0, (olcu.g - w * olcek) / 2) }}
        />
      </div>
      <p className="panel-soluk onz-not">Kaydedilmemiş değişiklikler de görünür; sayfadaki bağlantılar önizlemede çalışmaz.</p>
    </aside>
  );
}
