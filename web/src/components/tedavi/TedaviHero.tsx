/* eslint-disable @next/next/no-img-element -- eski sayfanın <img> işaretlemesi birebir korunur */
import { Portre } from "@/components/doktor/Hero";
import { bolum, tamAd } from "@/components/doktor/yardimci";
import type { DoktorSayfa, TedaviSayfa } from "@/data/doktor";
import { siteDomain } from "@/lib/site";

export type TedaviProps = { s: DoktorSayfa; t: TedaviSayfa };

const VARSAYILAN_GUNCELLEME = "2026-11-30"; // panelde tarih girilmemiş tedaviler
const TARIH = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** Son güncelleme: `detay.guncelleme` (ISO); yoksa ya da bozuksa (panel dışı yazılmış kayıt) sabit tarih. metin: "30 Kasım 2026". */
export function guncelleme(t: TedaviSayfa): { iso: string; metin: string } {
  const g = t.tedavi.detay.guncelleme ?? "";
  const iso = /^\d{4}-\d{2}-\d{2}$/.test(g) && !isNaN(+new Date(g)) ? g : VARSAYILAN_GUNCELLEME;
  return { iso, metin: TARIH.format(new Date(iso)) };
}

/** Site başlık dili: parantezli kısım ya da son kelime italik serif. */
export function emBaslik(b: string) {
  const p = b.indexOf(" (");
  if (p >= 0) return <>{b.slice(0, p)} <em>{b.slice(p + 1)}</em></>;
  const k = b.lastIndexOf(" ");
  return k > 0 ? <>{b.slice(0, k)} <em>{b.slice(k + 1)}</em></> : <>{b}</>;
}

export const baslik = (t: TedaviSayfa) => t.tedavi.detay.baslik ?? t.tedavi.ad;
export const sayfaUrl = (s: DoktorSayfa, t: TedaviSayfa) => `https://${siteDomain(s.site)}/tedaviler/${t.tedavi.slug}`;
export const sayfaBasligi = (s: DoktorSayfa, t: TedaviSayfa) => t.tedavi.seoBaslik ?? `${baslik(t)} | ${tamAd(s)}`;

function JsonLd({ s, t }: TedaviProps) {
  const kok = `https://${siteDomain(s.site)}/`;
  const url = sayfaUrl(s, t);
  const sss = t.tedavi.detay.sss ?? [];
  const ld = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "MedicalWebPage",
        name: sayfaBasligi(s, t),
        url,
        description: t.tedavi.seoAciklama || t.tedavi.kisaAciklama || "", // meta açıklamasıyla aynı sıra
        inLanguage: "tr",
        lastReviewed: guncelleme(t).iso,
        about: { "@type": "MedicalProcedure", name: baslik(t) },
        author: { "@type": "Physician", name: tamAd(s), url: kok },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Ana sayfa", item: kok },
          { "@type": "ListItem", position: 2, name: t.kategori.ad, item: `${kok}#hizmetler` },
          { "@type": "ListItem", position: 3, name: t.tedavi.ad, item: url },
        ],
      },
      ...(sss.length
        ? [{ "@type": "FAQPage", mainEntity: sss.map((x) => ({ "@type": "Question", name: x.soru, acceptedAnswer: { "@type": "Answer", text: x.cevap } })) }]
        : []),
    ],
  };
  // "<" kaçırılır: içerikteki "</script>" betiği erken kapatamaz
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />;
}

export function TedaviHero({ s, t }: TedaviProps) {
  const d = t.tedavi.detay;
  return (
    <>
      <JsonLd s={s} t={t} />
      <header className="hero sh">
        <div className="basefade"></div>
        <div className="grid-bg"></div>
        <div className="glow"></div>
        <div className="sh-in">
          <div className="sh-text">
            <nav className="crumb" aria-label="Sayfa yolu"><a href={bolum("hero")}>Ana sayfa</a><i aria-hidden="true">/</i><a href={bolum("hizmetler")}>{t.kategori.ad}</a><i aria-hidden="true">/</i><span aria-current="page">{t.tedavi.ad}</span></nav>
            <h1>{emBaslik(baslik(t))}</h1>
            {d.ozet && <p className="sub">{d.ozet}</p>}
            <div className="ctas">
              <a href={bolum("iletisim")} className="btn btn--primary">{s.metin.talep} →</a>
              <a href={s.ayar.randevuUrl} target="_blank" rel="noopener" className="btn btn--ghost">Randevu al</a>
            </div>
            <p className="sh-meta">Son güncelleme: {guncelleme(t).metin} · {tamAd(s)}</p>
          </div>
          {t.tedavi.kapak ? (
            <figure className="sh-img"><img src={t.tedavi.kapak} alt={t.tedavi.ad} fetchPriority="high" decoding="async" /><figcaption>{t.kategori.ad}</figcaption></figure>
          ) : (
            <Portre s={s} />
          )}
        </div>
      </header>
    </>
  );
}
