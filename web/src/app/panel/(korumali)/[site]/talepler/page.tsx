import { and, desc, eq } from "drizzle-orm";
import Link from "next/link";
import { SilDugmesi } from "@/components/panel/SilDugmesi";
import { db } from "@/db";
import { formTalep } from "@/db/schema";
import { tarih } from "@/lib/panel/tarih";
import { requireSite } from "@/lib/panel/yetki";
import { eskiTalepleriSil } from "@/lib/talep-saklama";
import { talepOkundu, talepSil } from "./actions";

export default async function Talepler({ params, searchParams }: PageProps<"/panel/[site]/talepler">) {
  const { site } = await requireSite((await params).site);
  await eskiTalepleriSil(site).catch(() => console.error("eski talepler silinemedi")); // liste yine açılsın
  const okunmamis = (await searchParams).filtre === "okunmamis";
  // ponytail: sayfalama yok; saklama süresi listeyi sınırlar, yüzlerce talepte sayfalama eklenir
  const liste = await db.select().from(formTalep)
    .where(and(eq(formTalep.site, site), okunmamis ? eq(formTalep.okundu, false) : undefined))
    .orderBy(desc(formTalep.olusturma), desc(formTalep.id));
  const yol = `/panel/${site}/talepler`;
  return (
    <>
      <div className="panel-baslik">
        <h1>Form talepleri</h1>
        <a className="pano-hap" href={`${yol}/csv`} download>CSV indir</a>
      </div>
      <section className="panel-bolum">
        <div className="pano-blok-ust">
          <nav aria-label="Filtre" className="panel-sekmeler">
            <Link href={yol} aria-current={okunmamis ? undefined : "page"}>Tümü</Link>
            <Link href={`${yol}?filtre=okunmamis`} aria-current={okunmamis ? "page" : undefined}>Okunmamış</Link>
          </nav>
          <span className="tdv-sayi">{liste.length} talep</span>
        </div>
        {liste.length ? (
          <div className="pano-tablo-kap">
            <table className="panel-tablo">
              <thead>
                <tr><th>Ad</th><th>Telefon</th><th>İşlem</th><th>Tarih</th><th>Durum</th><th><span className="gizli">İşlemler</span></th></tr>
              </thead>
              <tbody>
                {liste.map((t) => (
                  <tr key={t.id}>
                    <td className="pano-guclu"><Link href={`${yol}/${t.id}`} prefetch={false}>{t.ad}</Link></td>
                    <td>{t.telefon}</td>
                    <td>{t.islem || "—"}</td>
                    <td><time dateTime={t.olusturma.toISOString()}>{tarih(t.olusturma)}</time></td>
                    <td><span className={`tdv-etiket${t.okundu ? "" : " tdv-etiket--yeni"}`}>{t.okundu ? "Okundu" : "Yeni"}</span></td>
                    <td>
                      <span className="panel-satir-ic panel-satir-ic--sag">
                        <form action={talepOkundu.bind(null, site, t.id, !t.okundu, false)}>
                          <button type="submit">{t.okundu ? "Okunmadı yap" : "Okundu işaretle"}</button>
                        </form>
                        <SilDugmesi ad={t.ad} sil={talepSil.bind(null, site, t.id)} />
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="pano-bos">{okunmamis ? "Okunmamış talep yok." : "Henüz talep yok."}</p>
        )}
      </section>
    </>
  );
}
