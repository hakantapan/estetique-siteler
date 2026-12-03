/* eslint-disable @next/next/no-img-element -- panel küçük görseli: kapak adresi dışarıdan da olabilir, next/image ayarı gerekmez */
import { and, desc, eq, sql } from "drizzle-orm";
import Link from "next/link";
import { blogYayinda } from "@/data/blog";
import { db } from "@/db";
import { blogKategori, blogYazi } from "@/db/schema";
import { tarih } from "@/lib/panel/tarih";
import { requireSite } from "@/lib/panel/yetki";
import { siteDomain } from "@/lib/site";
import { KategoriListe } from "./kategori/KategoriListe";

type Durum = "yayinda" | "zamanlandi" | "taslak";
const DURUM_AD: Record<Durum, string> = { yayinda: "Yayında", zamanlandi: "Zamanlandı", taslak: "Taslak" };
const kapakGecerli = (u: string | null): u is string => !!u && (u.startsWith("/") || URL.canParse(u));

export default async function Blog({ params, searchParams }: PageProps<"/panel/[site]/blog">) {
  const { site } = await requireSite((await params).site);
  const sp = await searchParams;
  const [kategoriler, yazilar] = await Promise.all([
    db.select({ id: blogKategori.id, ad: blogKategori.ad }).from(blogKategori).where(eq(blogKategori.site, site)).orderBy(blogKategori.ad),
    db
      .select({ id: blogYazi.id, baslik: blogYazi.baslik, slug: blogYazi.slug, ozet: blogYazi.ozet, kapak: blogYazi.kapak, yazar: blogYazi.yazar, durum: blogYazi.durum, yayinTarihi: blogYazi.yayinTarihi, kategoriId: blogYazi.kategoriId, kategori: blogKategori.ad, canli: sql<number>`${blogYayinda(site)}` })
      .from(blogYazi)
      .leftJoin(blogKategori, and(eq(blogKategori.id, blogYazi.kategoriId), eq(blogKategori.site, site)))
      .where(eq(blogYazi.site, site))
      .orderBy(desc(blogYazi.id)), // ponytail: sayfalama yok; yazı sayısı yüzlere çıkınca eklenir
  ]);
  // sitede görünenle aynı koşul (veritabanı saati)
  const durumu = (y: (typeof yazilar)[number]): Durum => (y.durum === "taslak" ? "taslak" : y.canli ? "yayinda" : "zamanlandi");
  const say = (d: Durum) => yazilar.filter((y) => durumu(y) === d).length;
  const filtre = (["yayinda", "zamanlandi", "taslak"] as const).find((d) => d === sp.durum);
  const ara = typeof sp.q === "string" ? sp.q.trim().slice(0, 100) : "";
  const q = ara.toLocaleLowerCase("tr");
  const liste = yazilar.filter((y) => (!filtre || durumu(y) === filtre) && (!q || `${y.baslik} ${y.ozet ?? ""} ${y.kategori ?? ""}`.toLocaleLowerCase("tr").includes(q)));
  const kok = process.env.NODE_ENV === "production" ? `https://${siteDomain(site)}` : ""; // Tedaviler ile aynı: yerelde aynı alan adı
  const yol = `/panel/${site}/blog`;
  const sekmeYol = (d?: Durum) => `${yol}?${new URLSearchParams({ ...(d ? { durum: d } : {}), ...(ara ? { q: ara } : {}) })}`;
  const kartlar = [
    { ad: "Toplam yazı", deger: yazilar.length, alt: `${kategoriler.length} kategori` },
    { ad: "Yayında", deger: say("yayinda"), alt: "Sitede görünüyor" },
    { ad: "Zamanlandı", deger: say("zamanlandi"), alt: "Tarihi gelince yayınlanır" },
    { ad: "Taslak", deger: say("taslak"), alt: "Henüz yayınlanmadı" },
  ];
  const kategoriSayisi = new Map<number, number>();
  for (const y of yazilar) if (y.kategoriId) kategoriSayisi.set(y.kategoriId, (kategoriSayisi.get(y.kategoriId) ?? 0) + 1);

  return (
    <>
      <div className="panel-baslik">
        <h1>Blog</h1>
        <Link className="pano-ana-dugme" href={`${yol}/yeni`}><span>+</span> Yeni yazı</Link>
      </div>

      <div className="pano-kartlar blg-kartlar">
        {kartlar.map((k) => (
          <div key={k.ad} className="pano-kart">
            <span className="pano-kart-ad">{k.ad}</span>
            <div className="pano-kart-deger">{k.deger}</div>
            <div className="pano-kart-alt">{k.alt}</div>
          </div>
        ))}
      </div>

      <div className="blg-duzen">
        <section className="panel-bolum">
          <div className="pano-blok-ust tlp-arac">
            <nav aria-label="Durum" className="panel-sekmeler">
              <Link href={sekmeYol()} aria-current={filtre ? undefined : "page"}>Tümü ({yazilar.length})</Link>
              {(Object.keys(DURUM_AD) as Durum[]).map((d) => (
                <Link key={d} href={sekmeYol(d)} aria-current={filtre === d ? "page" : undefined}>{DURUM_AD[d]} ({say(d)})</Link>
              ))}
            </nav>
            <form className="tlp-ara" role="search">
              {filtre && <input type="hidden" name="durum" value={filtre} />}
              <input type="search" name="q" defaultValue={ara} placeholder="Başlık, özet ya da kategoride ara" aria-label="Yazılarda ara" />
            </form>
          </div>

          {liste.length ? (
            <ul className="blg-liste">
              {liste.map((y) => {
                const d = durumu(y);
                return (
                  <li key={y.id} className="blg-satir">
                    <Link className="blg-kapak" href={`${yol}/${y.id}`} tabIndex={-1} aria-hidden>
                      {kapakGecerli(y.kapak) ? <img src={y.kapak} alt="" loading="lazy" /> : <span>{y.baslik.charAt(0).toLocaleUpperCase("tr")}</span>}
                    </Link>
                    <div className="blg-govde">
                      <Link className="blg-baslik" href={`${yol}/${y.id}`}>{y.baslik}</Link>
                      {y.ozet && <p className="blg-ozet">{y.ozet}</p>}
                      <div className="blg-meta">
                        <span className={`tdv-etiket${d === "yayinda" ? " tdv-etiket--acik" : d === "zamanlandi" ? " blg-etiket--zaman" : ""}`}>{DURUM_AD[d]}</span>
                        {y.kategori && <span className="tlp-islem">{y.kategori}</span>}
                        {y.yayinTarihi && <time dateTime={y.yayinTarihi.toISOString()}>{tarih(y.yayinTarihi)}</time>}
                        {y.yazar && <span>{y.yazar}</span>}
                      </div>
                    </div>
                    <span className="tdv-eylem blg-eylem">
                      <Link className="tdv-dugme" href={`${yol}/${y.id}`}>Düzenle</Link>
                      <a className="tdv-dugme" href={`/panel/${site}/onizleme/blog/${y.id}`} target="_blank" rel="noopener">Önizle</a>
                      {d === "yayinda" && <a className="tdv-dugme tdv-dugme--ikon" href={`${kok}/blog/${y.slug}`} target="_blank" rel="noopener" aria-label={`${y.baslik}: sitede gör`} title="Sitede gör">↗</a>}
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="blg-bos">
              <p className="pano-bos">{yazilar.length ? "Bu filtreye uyan yazı yok." : "Henüz yazı yok."}</p>
              {!yazilar.length && <Link className="pano-ana-dugme" href={`${yol}/yeni`}><span>+</span> İlk yazıyı yaz</Link>}
            </div>
          )}
        </section>

        <section className="panel-bolum blg-kategori">
          <h2>Kategoriler <span className="tdv-sayi">{kategoriler.length}</span></h2>
          <KategoriListe key={site} site={site} kategoriler={kategoriler.map((k) => ({ ...k, sayi: kategoriSayisi.get(k.id) ?? 0 }))} />
        </section>
      </div>
    </>
  );
}
