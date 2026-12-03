import { asc, eq } from "drizzle-orm";
import Link from "next/link";
import { Ikon } from "@/components/panel/Ikon";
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
  const yayinda = tedaviler.filter((t) => t.yayinda).length;
  const detayli = tedaviler.filter((t) => t.yayinda && t.detayYayinda).length;
  const kartta = tedaviler.filter((t) => t.oneCikar).length;
  const ozet = [
    { ad: "Toplam tedavi", deger: tedaviler.length, alt: `${kategoriler.length} kategoride` },
    { ad: "Sitede listeleniyor", deger: yayinda, alt: `${tedaviler.length - yayinda} gizli` },
    { ad: "Detay sayfası açık", deger: detayli, alt: "yayındaki tedavilerden" },
    { ad: "Ana sayfa kartında", deger: kartta, alt: "öne çıkan" },
  ];
  return (
    <div className="tdv">
      <div className="pano-ust-satir">
        <h1 className="tdv-baslik">Tedaviler</h1>
        <div className="pano-eylemler">
          <Link className="pano-hap" href={`${yol}/kategori/yeni`}>+ Yeni kategori</Link>
          <Link className="pano-ana-dugme" href={`${yol}/yeni`}><span>+</span> Yeni tedavi</Link>
        </div>
      </div>

      <div className="pano-kartlar">
        {ozet.map((k) => (
          <div key={k.ad} className="pano-kart">
            <span className="pano-kart-ad">{k.ad}</span>
            <div className="pano-kart-deger">{k.deger}</div>
            <div className="pano-kart-alt">{k.alt}</div>
          </div>
        ))}
      </div>

      <section className="pano-blok">
        <div className="pano-blok-ust">
          <h2>Kategori sırası</h2>
          <span className="tdv-ipucu">Sürükleyin ya da oklarla taşıyın; ana sayfa kartları ve menü bu sırayı izler.</span>
        </div>
        <Sirala
          key={`${site}-k`}
          site={site}
          tablo="tedavi_kategori"
          etiket="Kategoriler"
          ogeler={kategoriler.map((k) => ({
            id: k.id,
            ad: k.ad,
            icerik: (
              <span className="tdv-satir tdv-satir--kategori">
                <span className="tdv-ad">{k.ad}</span>
                <span className="tdv-sayi">{tedaviler.filter((t) => t.kategoriId === k.id).length} tedavi</span>
                <span className="tdv-eylem">
                  <Link className="tdv-dugme" href={`${yol}/kategori/${k.id}`}>Düzenle</Link>
                  <SilDugmesi ad={k.ad} sil={kategoriSil.bind(null, site, k.id)} />
                </span>
              </span>
            ),
          }))}
        />
      </section>

      {kategoriler.map((k) => {
        const liste = tedaviler.filter((t) => t.kategoriId === k.id);
        return (
          <section className="pano-blok" key={k.id}>
            <div className="pano-blok-ust">
              <h2>{k.ad} <span className="tdv-sayi">{liste.length}</span></h2>
              <Link className="pano-hap pano-hap--kucuk" href={`${yol}/yeni?kategori=${k.id}`}>+ Tedavi ekle</Link>
            </div>
            {liste.length ? (
              <>
                <div className="tdv-basliklar" aria-hidden="true">
                  <span>Tedavi</span><span>Durum</span><span>İşlemler</span>
                </div>
                <Sirala
                  key={`${site}-${k.id}`}
                  site={site}
                  tablo="tedavi"
                  etiket={`${k.ad} tedavileri`}
                  ogeler={liste.map((t) => ({
                    id: t.id,
                    ad: t.ad,
                    icerik: (
                      <span className="tdv-satir">
                        <span className="tdv-ad">
                          <Link href={`${yol}/${t.id}`}>{t.ad}</Link>
                          {t.oneCikar && <span className="tdv-yildiz" title="Ana sayfa kartında">★</span>}
                        </span>
                        <span className="tdv-durum">
                          <span className={`tdv-etiket${t.yayinda ? " tdv-etiket--acik" : ""}`}>{t.yayinda ? "Listede" : "Gizli"}</span>
                          <span className={`tdv-etiket${t.detayYayinda ? " tdv-etiket--acik" : ""}`}>{t.detayYayinda ? "Detay sayfası" : "Detay yok"}</span>
                        </span>
                        <span className="tdv-eylem">
                          <Link className="tdv-dugme" href={`${yol}/${t.id}`}>Düzenle</Link>
                          {t.yayinda && t.detayYayinda && (
                            <a className="tdv-dugme tdv-dugme--ikon" href={`${kok}/tedaviler/${t.slug}`} target="_blank" rel="noopener" aria-label={`${t.ad}: sitede gör`} title="Sitede gör">
                              <Ikon ad="dis" boyut={14} />
                            </a>
                          )}
                        </span>
                      </span>
                    ),
                  }))}
                />
              </>
            ) : (
              <p className="pano-bos">Bu kategoride tedavi yok.</p>
            )}
          </section>
        );
      })}
    </div>
  );
}
