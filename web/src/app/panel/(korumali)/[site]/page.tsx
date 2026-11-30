import { and, count, desc, eq, sum } from "drizzle-orm";
import Link from "next/link";
import { db } from "@/db";
import { formTalep, tedavi } from "@/db/schema";
import { requireSite } from "@/lib/panel/yetki";
import { siteDomain } from "@/lib/site";

const tarih = (d: Date) => d.toLocaleString("tr-TR", { timeZone: "Europe/Istanbul", dateStyle: "medium", timeStyle: "short" });

export default async function Pano({ params }: PageProps<"/panel/[site]">) {
  const { site } = await requireSite((await params).site);
  const [[{ okunmamis }], [t], sonTalepler] = await Promise.all([
    db.select({ okunmamis: count() }).from(formTalep).where(and(eq(formTalep.site, site), eq(formTalep.okundu, false))),
    db.select({ toplam: count(), yayinda: sum(tedavi.yayinda) }).from(tedavi).where(eq(tedavi.site, site)),
    db.select({ id: formTalep.id, ad: formTalep.ad, olusturma: formTalep.olusturma }).from(formTalep)
      .where(eq(formTalep.site, site)).orderBy(desc(formTalep.olusturma), desc(formTalep.id)).limit(5),
  ]);
  const siteAdresi = process.env.NODE_ENV === "production" ? `https://${siteDomain(site)}` : "/";
  return (
    <>
      <h1>Pano</h1>
      <div className="panel-kartlar">
        <p className="panel-kart"><strong>{okunmamis}</strong> okunmamış talep</p>
        <p className="panel-kart"><strong>{Number(t.yayinda ?? 0)} / {t.toplam}</strong> tedavi yayında</p>
      </div>
      <h2>Son talepler</h2>
      {sonTalepler.length ? (
        <ul className="panel-liste">
          {sonTalepler.map((r) => (
            <li key={r.id}>
              <Link href={`/panel/${site}/talepler/${r.id}`}>{r.ad}</Link> <time dateTime={r.olusturma.toISOString()}>{tarih(r.olusturma)}</time>
            </li>
          ))}
        </ul>
      ) : (
        <p>Henüz talep yok.</p>
      )}
      <p><a href={siteAdresi} target="_blank" rel="noopener">Siteyi görüntüle</a></p>
    </>
  );
}
