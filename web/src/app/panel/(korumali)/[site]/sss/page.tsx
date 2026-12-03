import { asc, eq } from "drizzle-orm";
import Link from "next/link";
import { SilDugmesi } from "@/components/panel/SilDugmesi";
import { Sirala } from "@/components/panel/Sirala";
import { db } from "@/db";
import { konu, sss } from "@/db/schema";
import { requireSite } from "@/lib/panel/yetki";
import { konuSil, sssSil } from "./actions";
import { SoruFormu } from "./SoruFormu";

const SEKMELER = {
  sss: { ad: "Sıkça sorulan sorular", tekil: "soru", yeni: "Yeni soru", aciklama: "Ana sayfanın SSS bölümü. İlk soru “EN ÇOK” etiketiyle açık görünür; cevapta kalın yazı ve bağlantı kullanılabilir." },
  konu: { ad: "Sık sorulan konular", tekil: "konu", yeni: "Yeni konu", aciklama: "Ana sayfadaki kayan konu kartları. Cevap düz metindir." },
} as const;

export default async function SssKonular({ params, searchParams }: PageProps<"/panel/[site]/sss">) {
  const { site } = await requireSite((await params).site);
  const ara = await searchParams;
  const tablo = ara.sekme === "konu" ? "konu" : "sss";
  const sekme = SEKMELER[tablo];
  const t = tablo === "sss" ? sss : konu;
  const liste = await db.select().from(t).where(eq(t.site, site)).orderBy(asc(t.sira), asc(t.id));
  const duzenle = typeof ara.duzenle === "string" ? ara.duzenle : "";
  // başka sitenin ya da silinmiş kaydın id'si: form açılmaz
  const kayit = duzenle === "yeni" ? { id: null, soru: "", cevap: "" } : liste.find((x) => String(x.id) === duzenle);
  const yol = `/panel/${site}/sss`;
  return (
    <>
      <h1>SSS ve Konular</h1>
      <nav aria-label="Bölüm" className="panel-sekmeler">
        {(Object.keys(SEKMELER) as (keyof typeof SEKMELER)[]).map((k) => (
          <Link key={k} href={`${yol}?sekme=${k}`} aria-current={k === tablo ? "page" : undefined}>{SEKMELER[k].ad}</Link>
        ))}
      </nav>
      <p className="panel-aciklama">{sekme.aciklama}</p>
      {kayit && (
        <>
          <h2>{kayit.id ? `${sekme.ad}: düzenle` : sekme.yeni}</h2>
          {/* key: başka kayda/sekmeye/siteye geçilince form durumu sıfırlansın */}
          <SoruFormu key={`${site}-${tablo}-${duzenle}`} site={site} tablo={tablo} id={kayit.id} kayit={kayit} />
        </>
      )}
      <section className="panel-bolum">
        <div className="pano-blok-ust">
          <h2>Sıra <span className="tdv-sayi">{liste.length}</span></h2>
          <Link className="pano-ana-dugme" href={`${yol}?sekme=${tablo}&duzenle=yeni`}><span>+</span> {sekme.yeni}</Link>
        </div>
        {liste.length ? (
          <Sirala
            key={`${site}-${tablo}`}
            site={site}
            tablo={tablo}
            etiket={sekme.ad}
            ogeler={liste.map((x) => ({
              id: x.id,
              ad: x.soru,
              icerik: (
                <span className="panel-satir-ic">
                  <b>{x.soru}</b>
                  <Link href={`${yol}?sekme=${tablo}&duzenle=${x.id}`}>Düzenle</Link>
                  <SilDugmesi ad={x.soru} sil={(tablo === "sss" ? sssSil : konuSil).bind(null, site, x.id)} sonra={`${yol}?sekme=${tablo}`} />
                </span>
              ),
            }))}
          />
        ) : (
          <p className="pano-bos">Henüz {sekme.tekil} yok.</p>
        )}
      </section>
    </>
  );
}
