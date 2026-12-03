import { and, eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SilDugmesi } from "@/components/panel/SilDugmesi";
import { db } from "@/db";
import { formTalep } from "@/db/schema";
import { tarih } from "@/lib/panel/tarih";
import { requireSite } from "@/lib/panel/yetki";
import { talepOkundu, talepSil } from "../actions";
import { basHarf } from "../zaman";

export default async function TalepDetay({ params }: PageProps<"/panel/[site]/talepler/[id]">) {
  const p = await params;
  const { site } = await requireSite(p.site);
  const id = /^\d+$/.test(p.id) ? Number(p.id) : 0;
  const [t] = await db.select().from(formTalep).where(and(eq(formTalep.id, id), eq(formTalep.site, site)));
  if (!t) notFound();
  // açılınca okundu (GET yan etkisi; bağlantılar prefetch={false}, önyükleme okundu saymasın)
  if (!t.okundu) await db.update(formTalep).set({ okundu: true }).where(eq(formTalep.id, t.id));
  const yol = `/panel/${site}/talepler`;
  const tel = t.telefon.replace(/[^\d+]/g, "");
  const bilgiler: [string, React.ReactNode][] = [
    ["Telefon", <a key="t" href={`tel:${tel}`}>{t.telefon}</a>],
    ["E-posta", t.eposta ? <a key="e" href={`mailto:${encodeURIComponent(t.eposta)}`}>{t.eposta}</a> : "—"],
    ["İlgilendiği işlem", t.islem || "—"],
    ["Gönderim", <time key="z" dateTime={t.olusturma.toISOString()}>{tarih(t.olusturma)}</time>],
    ["KVKK onayı", <span key="k" className={`tdv-etiket${t.kvkkOnay ? " tdv-etiket--acik" : ""}`}>{t.kvkkOnay ? "Verildi" : "Yok"}</span>],
  ];

  return (
    <>
      <p className="panel-geri"><Link href={yol}>← Form talepleri</Link></p>
      <div className="tlp-detay-bas">
        <span className="tlp-avatar tlp-avatar--buyuk" aria-hidden>{basHarf(t.ad)}</span>
        <div>
          <h1>{t.ad}</h1>
          <p>{t.islem ? `${t.islem} hakkında talep` : "Genel talep"}</p>
        </div>
        <div className="tdv-eylem tlp-detay-eylem">
          <a className="pano-ana-dugme" href={`tel:${tel}`}>Ara</a>
          {t.eposta && <a className="pano-hap" href={`mailto:${encodeURIComponent(t.eposta)}`}>E-posta yaz</a>}
          <form action={talepOkundu.bind(null, site, t.id, false, true)}>
            <button type="submit" className="tdv-dugme">Okunmadı yap</button>
          </form>
          <SilDugmesi ad={t.ad} sil={talepSil.bind(null, site, t.id)} sonra={yol} />
        </div>
      </div>

      <div className="tlp-detay">
        <section className="panel-bolum tlp-detay-mesaj">
          <h2>Mesaj</h2>
          {t.mesaj?.trim() ? <blockquote>{t.mesaj}</blockquote> : <p className="pano-bos">Mesaj yazılmamış.</p>}
        </section>
        <section className="panel-bolum">
          <h2>İletişim bilgileri</h2>
          <dl className="panel-detay tlp-bilgi">
            {bilgiler.map(([k, v]) => (
              <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
            ))}
          </dl>
        </section>
      </div>
    </>
  );
}
