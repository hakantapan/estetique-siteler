"use client";

import { useEffect, useRef, useState, type RefObject } from "react";

type Cihaz = "masaustu" | "mobil";
const GENISLIK: Record<Cihaz, number> = { masaustu: 1280, mobil: 390 };

type Props = { site: string; tur: "tedavi" | "blog"; form: RefObject<HTMLFormElement | null>; surum: number };

/**
 * Formun yanında sitedeki sayfanın canlı önizlemesi. Çerçeve aynı kökenden açılır; taslak postMessage ile gider,
 * çizim sunucuda sitedeki bileşenlerle yapılır. Çerçeve gerçek cihaz genişliğinde çizilip kutuya sığacak kadar küçültülür.
 */
export function CanliOnizleme({ site, tur, form, surum }: Props) {
  const cerceve = useRef<HTMLIFrameElement>(null);
  const kutu = useRef<HTMLDivElement>(null);
  const [cihaz, setCihaz] = useState<Cihaz>("masaustu");
  const [olcu, setOlcu] = useState({ g: 0, y: 0 });
  const hazir = useRef(false);

  const gonder = () => {
    const f = form.current;
    const w = cerceve.current?.contentWindow;
    if (!f || !w || !hazir.current) return;
    const alanlar = [...new FormData(f)].filter((x): x is [string, string] => typeof x[1] === "string");
    w.postMessage({ tip: "onizleme", tur, alanlar }, location.origin);
  };
  const gonderRef = useRef(gonder);
  useEffect(() => { gonderRef.current = gonder; });

  // yazarken her tuşta değil, 400 ms durunca
  useEffect(() => {
    const z = setTimeout(() => gonderRef.current(), 400);
    return () => clearTimeout(z);
  }, [surum]);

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
  return (
    <aside className="onz" aria-label="Canlı önizleme">
      <div className="onz-ust">
        <h2>Canlı önizleme</h2>
        <div className="panel-sekme onz-cihaz" role="group" aria-label="Görünüm">
          {(["masaustu", "mobil"] as const).map((c) => (
            <button key={c} type="button" aria-pressed={cihaz === c} className={cihaz === c ? "aktif" : undefined} onClick={() => setCihaz(c)}>
              {c === "masaustu" ? "Masaüstü" : "Mobil"}
            </button>
          ))}
        </div>
      </div>
      <div className="onz-kutu" ref={kutu}>
        <iframe
          ref={cerceve}
          title="Sayfa önizlemesi"
          src={`/panel/${site}/onizleme/canli`}
          style={{ width: w, height: olcek ? olcu.y / olcek : "100%", transform: `scale(${olcek || 1})`, left: Math.max(0, (olcu.g - w * olcek) / 2) }}
        />
      </div>
      <p className="panel-soluk onz-not">Kaydedilmemiş değişiklikler de görünür; sayfadaki bağlantılar önizlemede çalışmaz.</p>
    </aside>
  );
}
