import { and, desc, eq, sql } from "drizzle-orm";
import Link from "next/link";
import { blogYayinda } from "@/data/blog";
import { db } from "@/db";
import { blogKategori, blogYazi } from "@/db/schema";
import { tarih } from "@/lib/panel/tarih";
import { requireSite } from "@/lib/panel/yetki";
import { siteDomain } from "@/lib/site";
import { KategoriListe } from "./kategori/KategoriListe";

export default async function Blog({ params }: PageProps<"/panel/[site]/blog">) {
  const { site } = await requireSite((await params).site);
  const [kategoriler, yazilar] = await Promise.all([
    db.select({ id: blogKategori.id, ad: blogKategori.ad }).from(blogKategori).where(eq(blogKategori.site, site)).orderBy(blogKategori.ad),
    db
      .select({ id: blogYazi.id, baslik: blogYazi.baslik, slug: blogYazi.slug, durum: blogYazi.durum, yayinTarihi: blogYazi.yayinTarihi, kategori: blogKategori.ad, canli: sql<number>`${blogYayinda(site)}` })
      .from(blogYazi)
      .leftJoin(blogKategori, and(eq(blogKategori.id, blogYazi.kategoriId), eq(blogKategori.site, site)))
      .where(eq(blogYazi.site, site))
      .orderBy(desc(blogYazi.id)), // ponytail: sayfalama yok; yazı sayısı yüzlere çıkınca eklenir
  ]);
  const kok = process.env.NODE_ENV === "production" ? `https://${siteDomain(site)}` : ""; // Tedaviler ile aynı: yerelde aynı alan adı
  const yol = `/panel/${site}/blog`;
  return (
    <>
      <div className="panel-baslik">
        <h1>Blog</h1>
        <Link className="pano-ana-dugme" href={`${yol}/yeni`}><span>+</span> Yeni yazı</Link>
      </div>

      <section className="panel-bolum">
        <h2>Kategoriler</h2>
        <KategoriListe key={site} site={site} kategoriler={kategoriler} />
      </section>

      <section className="panel-bolum">
        <h2>Yazılar <span className="tdv-sayi">{yazilar.length}</span></h2>
        {yazilar.length ? (
          <table className="panel-tablo">
            <thead>
              <tr><th>Başlık</th><th>Durum</th><th>Tarih</th><th>Kategori</th><th>İşlem</th></tr>
            </thead>
            <tbody>
              {yazilar.map((y) => {
                const yayinda = !!y.canli; // sitede görünenle aynı koşul (veritabanı saati)
                const durum = y.durum === "taslak" ? "Taslak" : yayinda ? "Yayında" : "Zamanlandı";
                return (
                  <tr key={y.id}>
                    <td className="pano-guclu"><Link href={`${yol}/${y.id}`}>{y.baslik}</Link></td>
                    <td><span className={`tdv-etiket${yayinda ? " tdv-etiket--acik" : ""}`}>{durum}</span></td>
                    <td>{y.yayinTarihi ? <time dateTime={y.yayinTarihi.toISOString()}>{tarih(y.yayinTarihi)}</time> : "—"}</td>
                    <td>{y.kategori ?? "—"}</td>
                    <td>
                      <span className="panel-satir-ic">
                        <Link href={`${yol}/${y.id}`}>Düzenle</Link>
                        {yayinda && <a href={`${kok}/blog/${y.slug}`} target="_blank" rel="noopener">Sitede gör</a>}
                        <a href={`/panel/${site}/onizleme/blog/${y.id}`} target="_blank" rel="noopener">Önizle</a>
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <p className="pano-bos">Henüz yazı yok.</p>
        )}
      </section>
    </>
  );
}
