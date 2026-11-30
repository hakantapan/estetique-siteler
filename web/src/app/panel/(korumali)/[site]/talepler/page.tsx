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
      <h1>Form talepleri</h1>
      <nav aria-label="Filtre" className="panel-sekmeler">
        <Link href={yol} aria-current={okunmamis ? undefined : "page"}>Tümü</Link>
        <Link href={`${yol}?filtre=okunmamis`} aria-current={okunmamis ? "page" : undefined}>Okunmamış</Link>
      </nav>
      <p className="panel-araclar"><a href={`${yol}/csv`} download>CSV indir</a></p>
      {liste.length ? (
        <ul className="panel-liste panel-talepler">
          {liste.map((t) => (
            <li key={t.id}>
              <span className="panel-satir-ic">
                {t.okundu ? <Link href={`${yol}/${t.id}`} prefetch={false}>{t.ad}</Link> : <b><Link href={`${yol}/${t.id}`} prefetch={false}>{t.ad}</Link> (yeni)</b>}
                <span>{t.telefon}</span>
                {t.islem && <span>{t.islem}</span>}
                <time dateTime={t.olusturma.toISOString()}>{tarih(t.olusturma)}</time>
                <form action={talepOkundu.bind(null, site, t.id, !t.okundu, false)}>
                  <button type="submit">{t.okundu ? "Okunmadı yap" : "Okundu işaretle"}</button>
                </form>
                <SilDugmesi ad={t.ad} sil={talepSil.bind(null, site, t.id)} />
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p>{okunmamis ? "Okunmamış talep yok." : "Henüz talep yok."}</p>
      )}
    </>
  );
}
