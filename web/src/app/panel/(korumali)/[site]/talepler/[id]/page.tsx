import { and, eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SilDugmesi } from "@/components/panel/SilDugmesi";
import { db } from "@/db";
import { formTalep } from "@/db/schema";
import { tarih } from "@/lib/panel/tarih";
import { requireSite } from "@/lib/panel/yetki";
import { talepOkundu, talepSil } from "../actions";

export default async function TalepDetay({ params }: PageProps<"/panel/[site]/talepler/[id]">) {
  const p = await params;
  const { site } = await requireSite(p.site);
  const id = /^\d+$/.test(p.id) ? Number(p.id) : 0;
  const [t] = await db.select().from(formTalep).where(and(eq(formTalep.id, id), eq(formTalep.site, site)));
  if (!t) notFound();
  // açılınca okundu (GET yan etkisi; bağlantılar prefetch={false}, önyükleme okundu saymasın)
  if (!t.okundu) await db.update(formTalep).set({ okundu: true }).where(eq(formTalep.id, t.id));
  const yol = `/panel/${site}/talepler`;
  const satirlar: [string, React.ReactNode][] = [
    ["Tarih", <time key="t" dateTime={t.olusturma.toISOString()}>{tarih(t.olusturma)}</time>],
    ["Telefon", <a key="t" href={`tel:${t.telefon.replace(/[^\d+]/g, "")}`}>{t.telefon}</a>],
    ["E-posta", t.eposta ? <a key="e" href={`mailto:${encodeURIComponent(t.eposta)}`}>{t.eposta}</a> : "—"],
    ["İşlem", t.islem || "—"],
    ["Mesaj", t.mesaj ? <span key="m" style={{ whiteSpace: "pre-wrap" }}>{t.mesaj}</span> : "—"],
    ["KVKK onayı", t.kvkkOnay ? "Var" : "Yok"],
  ];
  return (
    <>
      <p className="panel-geri"><Link href={yol}>← Form talepleri</Link></p>
      <h1>{t.ad}</h1>
      <section className="panel-bolum">
        <dl className="panel-detay">
          {satirlar.map(([k, v]) => (
            <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
          ))}
        </dl>
      </section>
      <div className="panel-araclar panel-araclar--ikincil">
        <form action={talepOkundu.bind(null, site, t.id, false, true)}>
          <button type="submit">Okunmadı yap</button>
        </form>
        <SilDugmesi ad={t.ad} sil={talepSil.bind(null, site, t.id)} sonra={yol} />
      </div>
    </>
  );
}
