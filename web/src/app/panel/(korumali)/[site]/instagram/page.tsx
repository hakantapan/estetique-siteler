import { asc, eq } from "drizzle-orm";
import Link from "next/link";
import { SilDugmesi } from "@/components/panel/SilDugmesi";
import { Sirala } from "@/components/panel/Sirala";
import { db } from "@/db";
import { video } from "@/db/schema";
import { requireSite } from "@/lib/panel/yetki";
import { videoSil } from "./actions";
import { VideoFormu } from "./VideoFormu";

export default async function Instagram({ params, searchParams }: PageProps<"/panel/[site]/instagram">) {
  const { site } = await requireSite((await params).site);
  const ara = await searchParams;
  const liste = await db.select().from(video).where(eq(video.site, site)).orderBy(asc(video.sira), asc(video.id));
  const duzenle = typeof ara.duzenle === "string" ? ara.duzenle : "";
  // başka sitenin ya da silinmiş kaydın id'si: form açılmaz
  const kayit = duzenle === "yeni" ? { id: null, url: "", baslik: "", kapak: null } : liste.find((x) => String(x.id) === duzenle);
  const yol = `/panel/${site}/instagram`;
  return (
    <>
      <h1>Instagram</h1>
      <p className="panel-aciklama">Ana sayfadaki “Instagram videolarım” şeridi. Her kart videonun Instagram gönderisine bağlanır.</p>
      {kayit && (
        <>
          <h2>{kayit.id ? "Videoyu düzenle" : "Yeni video"}</h2>
          {/* key: başka kayda/siteye geçilince form durumu sıfırlansın */}
          <VideoFormu key={`${site}-${duzenle}`} site={site} id={kayit.id} kayit={kayit} />
        </>
      )}
      <section className="panel-bolum">
        <div className="pano-blok-ust">
          <h2>Sıra <span className="tdv-sayi">{liste.length}</span></h2>
          <Link className="pano-ana-dugme" href={`${yol}?duzenle=yeni`}><span>+</span> Yeni video</Link>
        </div>
        {liste.length ? (
          <Sirala
            key={site}
            site={site}
            tablo="video"
            etiket="Videolar"
            ogeler={liste.map((v) => ({
              id: v.id,
              ad: v.baslik,
              icerik: (
                <span className="panel-satir-ic">
                  <b>{v.baslik}</b>
                  <Link href={`${yol}?duzenle=${v.id}`}>Düzenle</Link>
                  <a href={v.url} target="_blank" rel="noopener">Instagram&apos;da aç ↗</a>
                  <SilDugmesi ad={v.baslik} sil={videoSil.bind(null, site, v.id)} sonra={yol} />
                </span>
              ),
            }))}
          />
        ) : (
          <p className="pano-bos">Henüz video yok.</p>
        )}
      </section>
    </>
  );
}
