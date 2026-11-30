/* eslint-disable @next/next/no-img-element -- kapaklar panelden yüklenen yerel dosyalar; diğer sayfalarla aynı düz <img> */
import type { BlogKart } from "@/data/blog";
import type { DoktorSayfa } from "@/data/doktor";

const TARIH = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Istanbul" });
/** "20 Kasım 2026"; saat dilimi İstanbul (sunucu UTC olsa da gece yarısı yazılar yanlış güne düşmesin). */
export const blogTarih = (d: Date) => TARIH.format(d);

/** Başlık bandı (doktor.css'in hero arka planıyla) + kart ızgarası; yazı yoksa sayfa 404 verdiğinden boş durum yok. */
export function BlogListe({ s, yazilar }: { s: DoktorSayfa; yazilar: BlogKart[] }) {
  return (
    <main>
      <header className="hero bl-head">
        <div className="basefade"></div>
        <div className="grid-bg"></div>
        <div className="glow"></div>
        <div className="bl-in">
          <div className="overline">{s.ayar.ad}</div>
          <h1>Blog <em>yazıları</em></h1>
        </div>
      </header>
      <div className="bl-liste">
        <ul className="bl-grid">
          {yazilar.map((y) => (
            <li key={y.slug}>
              <a className="bl-kart" href={`/blog/${y.slug}`}>
                {y.kapak && <img src={y.kapak} alt="" loading="lazy" decoding="async" />}
                <div className="bl-kart-ic">
                  <p className="bl-meta">
                    {y.kategori && <span>{y.kategori}</span>}
                    <time dateTime={y.yayinTarihi.toISOString()}>{blogTarih(y.yayinTarihi)}</time>
                  </p>
                  <h2>{y.baslik}</h2>
                  {y.ozet && <p className="bl-ozet">{y.ozet}</p>}
                </div>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
