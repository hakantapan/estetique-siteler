"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { canliOnizle, type OnizlemeTur } from "../actions";

export type OnizlemeMesaj = { tip: "onizleme"; tur: OnizlemeTur; alanlar: [string, string][] };

/** Üst pencereden (aynı köken) taslağı alır, sunucuda çizdirir; yalnız son isteğin sonucu gösterilir. */
export function Alici({ site }: { site: string }) {
  const [icerik, setIcerik] = useState<ReactNode>(null);
  const sira = useRef(0);
  const [odak, setOdak] = useState(""); // SSS/konu: düzenlenen soru açılıp görünür yere kaydırılır
  useEffect(() => {
    const al = async (e: MessageEvent<OnizlemeMesaj>) => {
      if (e.origin !== location.origin || e.source !== parent || e.data?.tip !== "onizleme") return;
      const f = new FormData();
      for (const [k, v] of e.data.alanlar) f.append(k, v);
      const n = ++sira.current;
      const y = await canliOnizle(site, e.data.tur, f).catch(() => null);
      if (n === sira.current && y) {
        setIcerik(y);
        setOdak(e.data.alanlar.find(([k]) => k === "soru")?.[1].trim() ?? "");
      }
    };
    addEventListener("message", al);
    parent.postMessage({ tip: "hazir" }, location.origin);
    return () => removeEventListener("message", al);
  }, [site]);
  useLayoutEffect(() => {
    if (!odak) return;
    const el = [...document.querySelectorAll<HTMLElement>("#sss details, #konular .tcard")].find((x) => x.innerText.includes(odak));
    if (el instanceof HTMLDetailsElement) el.open = true;
    el?.scrollIntoView({ block: "center", inline: "center" });
  }, [icerik, odak]);
  return icerik ?? <p className="onz-bekle">Önizleme hazırlanıyor…</p>;
}
