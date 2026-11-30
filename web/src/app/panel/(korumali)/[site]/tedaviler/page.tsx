import { asc, eq } from "drizzle-orm";
import Link from "next/link";
import { SilDugmesi } from "@/components/panel/SilDugmesi";
import { Sirala } from "@/components/panel/Sirala";
import { db } from "@/db";
import { tedavi, tedaviKategori } from "@/db/schema";
import { requireSite } from "@/lib/panel/yetki";
import { siteDomain } from "@/lib/site";
import { kategoriSil } from "./actions";

export default async function Tedaviler({ params }: PageProps<"/panel/[site]/tedaviler">) {
  const { site } = await requireSite((await params).site);
  const [kategoriler, tedaviler] = await Promise.all([
    db.select().from(tedaviKategori).where(eq(tedaviKategori.site, site)).orderBy(asc(tedaviKategori.sira), asc(tedaviKategori.id)),
    db
      .select({ id: tedavi.id, kategoriId: tedavi.kategoriId, ad: tedavi.ad, slug: tedavi.slug, yayinda: tedavi.yayinda, detayYayinda: tedavi.detayYayinda, oneCikar: tedavi.oneCikar })
      .from(tedavi)
      .where(eq(tedavi.site, site))
      .orderBy(asc(tedavi.sira), asc(tedavi.id)),
  ]);
  const kok = process.env.NODE_ENV === "production" ? `https://${siteDomain(site)}` : ""; // Pano ile aynı: yerelde aynı alan adı
  const yol = `/panel/${site}/tedaviler`;
  return (
    <>
      <h1>Tedaviler</h1>
      <p className="panel-araclar">
        <Link href={`${yol}/yeni`}>+ Yeni tedavi</Link>
        <Link href={`${yol}/kategori/yeni`}>+ Yeni kategori</Link>
      </p>

      <section className="panel-bolum">
        <h2>Kategori sırası</h2>
        <p>Ana sayfadaki kartların ve menü sütunlarının sırası.</p>
        <Sirala
          key={`${site}-k`}
          site={site}
          tablo="tedavi_kategori"
          etiket="Kategoriler"
          ogeler={kategoriler.map((k) => ({
            id: k.id,
            ad: k.ad,
            icerik: (
              <span className="panel-satir-ic">
                <b>{k.ad}</b>
                <Link href={`${yol}/kategori/${k.id}`}>Düzenle</Link>
                <SilDugmesi ad={k.ad} sil={kategoriSil.bind(null, site, k.id)} />
              </span>
            ),
          }))}
        />
      </section>

      {kategoriler.map((k) => {
        const liste = tedaviler.filter((t) => t.kategoriId === k.id);
        return (
          <section className="panel-bolum" key={k.id}>
            <h2>{k.ad} <small>({liste.length})</small></h2>
            {liste.length ? (
              <Sirala
                key={`${site}-${k.id}`}
                site={site}
                tablo="tedavi"
                etiket={`${k.ad} tedavileri`}
                ogeler={liste.map((t) => ({
                  id: t.id,
                  ad: t.ad,
                  icerik: (
                    <span className="panel-satir-ic">
                      <b>{t.ad}</b>
                      <span className={`panel-rozet${t.yayinda ? " panel-rozet--acik" : ""}`}>{t.yayinda ? "Yayında" : "Gizli"}</span>
                      <span className={`panel-rozet${t.detayYayinda ? " panel-rozet--acik" : ""}`}>{t.detayYayinda ? "Detay yayında" : "Detay yok"}</span>
                      {t.oneCikar && <span className="panel-rozet">Kartta</span>}
                      <Link href={`${yol}/${t.id}`}>Düzenle</Link>
                      {t.yayinda && t.detayYayinda && <a href={`${kok}/tedaviler/${t.slug}`} target="_blank" rel="noopener">Sitede gör</a>}
                    </span>
                  ),
                }))}
              />
            ) : (
              <p>Bu kategoride tedavi yok.</p>
            )}
            <p><Link href={`${yol}/yeni?kategori=${k.id}`}>+ Bu kategoriye tedavi ekle</Link></p>
          </section>
        );
      })}
    </>
  );
}
