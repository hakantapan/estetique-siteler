/* eslint-disable @next/next/no-img-element -- kapak panelden yüklenen yerel dosya; diğer sayfalarla aynı düz <img> */
import { BLOG, tamAd } from "@/components/doktor/yardimci";
import type { BlogDetay } from "@/data/blog";
import type { DoktorSayfa } from "@/data/doktor";
import { siteDomain } from "@/lib/site";
import { blogTarih } from "./BlogListe";

export const blogUrl = (s: DoktorSayfa, slug: string) => `https://${siteDomain(s.site)}${BLOG}/${slug}`;

function JsonLd({ s, y }: { s: DoktorSayfa; y: BlogDetay }) {
  const kok = `https://${siteDomain(s.site)}`;
  const ld = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: y.baslik,
    description: y.seoAciklama ?? y.ozet ?? undefined,
    image: y.kapak && URL.canParse(y.kapak, kok) ? new URL(y.kapak, kok).href : undefined, // eski kayıttaki bozuk adres sayfayı düşürmesin
    datePublished: y.yayinTarihi.toISOString(),
    inLanguage: "tr",
    mainEntityOfPage: blogUrl(s, y.slug),
    author: { "@type": "Physician", name: tamAd(s), url: `${kok}/` },
  };
  // "<" kaçırılır: başlıktaki "</script>" betiği erken kapatamaz
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />;
}

/** Yazı sayfasının içeriği (Kabuk ve Nav'ın içinde); gövde kayıtta temizlenmiş HTML. Panel önizlemesi de bunu kullanır. */
export function BlogYazi({ s, y }: { s: DoktorSayfa; y: BlogDetay }) {
  return (
    <>
      <JsonLd s={s} y={y} />
      <main>
        <article>
          <header className="hero bl-head">
            <div className="basefade"></div>
            <div className="grid-bg"></div>
            <div className="glow"></div>
            <div className="bl-in bl-in--yazi">
              <div className="overline">{y.kategori ?? "Blog"}</div>
              <h1>{y.baslik}</h1>
              <p className="bl-meta">
                <time dateTime={y.yayinTarihi.toISOString()}>{blogTarih(y.yayinTarihi)}</time>
                <span>{y.yazar ?? tamAd(s)}</span>
              </p>
            </div>
          </header>
          <div className="bl-yazi">
            {y.kapak && <img className="bl-kapak" src={y.kapak} alt="" fetchPriority="high" decoding="async" />}
            <div className="bl-govde" dangerouslySetInnerHTML={{ __html: y.govde }} />
            <a className="bl-geri" href={BLOG}>← Tüm yazılar</a>
          </div>
        </article>
      </main>
    </>
  );
}
