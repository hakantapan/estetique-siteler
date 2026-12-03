"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { canliOnizle } from "../actions";

export type OnizlemeMesaj = { tip: "onizleme"; tur: "tedavi" | "blog"; alanlar: [string, string][] };

/** Üst pencereden (aynı köken) taslağı alır, sunucuda çizdirir; yalnız son isteğin sonucu gösterilir. */
export function Alici({ site }: { site: string }) {
  const [icerik, setIcerik] = useState<ReactNode>(null);
  const sira = useRef(0);
  useEffect(() => {
    const al = async (e: MessageEvent<OnizlemeMesaj>) => {
      if (e.origin !== location.origin || e.source !== parent || e.data?.tip !== "onizleme") return;
      const f = new FormData();
      for (const [k, v] of e.data.alanlar) f.append(k, v);
      const n = ++sira.current;
      const y = await canliOnizle(site, e.data.tur, f).catch(() => null);
      if (n === sira.current && y) setIcerik(y);
    };
    addEventListener("message", al);
    parent.postMessage({ tip: "hazir" }, location.origin);
    return () => removeEventListener("message", al);
  }, [site]);
  return icerik ?? <p className="onz-bekle">Önizleme hazırlanıyor…</p>;
}
