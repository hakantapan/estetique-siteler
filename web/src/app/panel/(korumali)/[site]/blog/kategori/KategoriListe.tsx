"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { SilDugmesi } from "@/components/panel/SilDugmesi";
import type { PanelSite } from "@/lib/panel/yetki";
import { blogKategoriKaydet, blogKategoriSil } from "../actions";

/** Blog kategorileri: listele, sil (yazılar kategorisiz kalır), ad yazıp ekle. */
export function KategoriListe({ site, kategoriler }: { site: PanelSite; kategoriler: { id: number; ad: string; sayi?: number }[] }) {
  const router = useRouter();
  const [ad, setAd] = useState("");
  const [hata, setHata] = useState("");
  const [bekliyor, basla] = useTransition();

  return (
    <div className="panel-kategoriler">
      {kategoriler.length ? (
        <ul className="panel-kategori-liste">
          {kategoriler.map((k) => (
            <li key={k.id}>
              <span className="blg-kat-ad">{k.ad}</span>
              {k.sayi !== undefined && <span className="blg-kat-sayi" title={`${k.sayi} yazı`}>{k.sayi}</span>}
              <SilDugmesi ad={k.ad} sil={blogKategoriSil.bind(null, site, k.id)} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="pano-bos">Henüz kategori yok.</p>
      )}
      <form
        className="panel-kategori-ekle"
        onSubmit={(e) => {
          e.preventDefault();
          setHata("");
          basla(async () => {
            const r = await blogKategoriKaydet(site, ad).catch(() => ({ ok: false as const, hata: "Eklenemedi; bağlantınızı kontrol edin." }));
            if (!r.ok) return setHata(r.hata);
            setAd("");
            router.refresh();
          });
        }}
      >
        <label htmlFor="yeni-kategori">Yeni kategori</label>
        <input id="yeni-kategori" value={ad} onChange={(e) => setAd(e.target.value)} maxLength={160} aria-invalid={!!hata} aria-describedby="yeni-kategori-hata" />
        <button type="submit" disabled={bekliyor || !ad.trim()}>+ Ekle</button>
        <span id="yeni-kategori-hata" role="alert" className="panel-hata">{hata}</span>
      </form>
    </div>
  );
}
