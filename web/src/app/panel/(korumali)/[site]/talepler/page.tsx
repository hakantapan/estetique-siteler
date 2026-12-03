import { desc, eq } from "drizzle-orm";
import Link from "next/link";
import { SilDugmesi } from "@/components/panel/SilDugmesi";
import { db } from "@/db";
import { formTalep } from "@/db/schema";
import { tarih } from "@/lib/panel/tarih";
import { requireSite } from "@/lib/panel/yetki";
import { eskiTalepleriSil } from "@/lib/talep-saklama";
import { talepOkundu, talepSil } from "./actions";
import { basHarf, kisaZaman } from "./zaman";

export default async function Talepler({ params, searchParams }: PageProps<"/panel/[site]/talepler">) {
  const { site } = await requireSite((await params).site);
  await eskiTalepleriSil(site).catch(() => console.error("eski talepler silinemedi")); // liste yine açılsın
  const sp = await searchParams;
  const okunmamis = sp.filtre === "okunmamis";
  const ara = typeof sp.q === "string" ? sp.q.trim().slice(0, 100) : "";
  // ponytail: sayfalama yok, süzme bellekte; saklama süresi listeyi sınırlar, yüzlerce talepte SQL'e taşınır
  const tumu = await db.select().from(formTalep).where(eq(formTalep.site, site)).orderBy(desc(formTalep.olusturma), desc(formTalep.id));
  const q = ara.toLocaleLowerCase("tr");
  const liste = tumu.filter((t) => (!okunmamis || !t.okundu) && (!q || [t.ad, t.telefon, t.eposta, t.islem, t.mesaj].join(" ").toLocaleLowerCase("tr").includes(q)));
  const yeni = tumu.filter((t) => !t.okundu).length;
  const simdi = new Date();
  const gunOnce = (n: number) => tumu.filter((t) => simdi.getTime() - t.olusturma.getTime() < n * 86_400_000).length;
  const yol = `/panel/${site}/talepler`;
  const filtreYol = (o: boolean) => `${yol}?${new URLSearchParams({ ...(o ? { filtre: "okunmamis" } : {}), ...(ara ? { q: ara } : {}) })}`;
  const kartlar = [
    { ad: "Toplam talep", deger: tumu.length, alt: "Saklama süresi içindekiler" },
    { ad: "Okunmamış", deger: yeni, alt: yeni ? "Yanıt bekliyor" : "Hepsi okundu" },
    { ad: "Son 7 gün", deger: gunOnce(7), alt: "Yeni gelen talepler" },
    { ad: "Son 30 gün", deger: gunOnce(30), alt: "Aylık toplam" },
  ];

  return (
    <>
      <div className="panel-baslik">
        <h1>Form talepleri</h1>
        <a className="pano-hap" href={`${yol}/csv`} download>↓ CSV indir</a>
      </div>

      <div className="pano-kartlar tlp-kartlar">
        {kartlar.map((k) => (
          <div key={k.ad} className={`pano-kart${k.ad === "Okunmamış" && yeni ? " tlp-kart--vurgu" : ""}`}>
            <span className="pano-kart-ad">{k.ad}</span>
            <div className="pano-kart-deger">{k.deger}</div>
            <div className="pano-kart-alt">{k.alt}</div>
          </div>
        ))}
      </div>

      <section className="panel-bolum">
        <div className="pano-blok-ust tlp-arac">
          <nav aria-label="Filtre" className="panel-sekmeler">
            <Link href={filtreYol(false)} aria-current={okunmamis ? undefined : "page"}>Tümü ({tumu.length})</Link>
            <Link href={filtreYol(true)} aria-current={okunmamis ? "page" : undefined}>Okunmamış ({yeni})</Link>
          </nav>
          <form className="tlp-ara" role="search">
            {okunmamis && <input type="hidden" name="filtre" value="okunmamis" />}
            <input type="search" name="q" defaultValue={ara} placeholder="Ad, telefon, işlem ya da mesajda ara" aria-label="Taleplerde ara" />
          </form>
        </div>

        {liste.length ? (
          <ul className="tlp-liste">
            {liste.map((t) => (
              <li key={t.id} className={`tlp-satir${t.okundu ? "" : " tlp-satir--yeni"}`}>
                <span className="tlp-avatar" aria-hidden>{basHarf(t.ad)}</span>
                <Link className="tlp-icerik" href={`${yol}/${t.id}`} prefetch={false}>
                  <span className="tlp-ust">
                    <strong>{t.ad}</strong>
                    {!t.okundu && <span className="tdv-etiket tdv-etiket--yeni">Yeni</span>}
                    {t.islem && <span className="tlp-islem">{t.islem}</span>}
                  </span>
                  <span className="tlp-mesaj">{t.mesaj?.trim() || "Mesaj yazılmamış."}</span>
                </Link>
                <span className="tlp-yan">
                  <time dateTime={t.olusturma.toISOString()} title={tarih(t.olusturma)}>{kisaZaman(t.olusturma, simdi)}</time>
                  <a className="tlp-tel" href={`tel:${t.telefon.replace(/[^\d+]/g, "")}`}>{t.telefon}</a>
                </span>
                <span className="tdv-eylem tlp-eylem">
                  <form action={talepOkundu.bind(null, site, t.id, !t.okundu, false)}>
                    <button type="submit" className="tdv-dugme">{t.okundu ? "Okunmadı yap" : "Okundu"}</button>
                  </form>
                  <SilDugmesi ad={t.ad} sil={talepSil.bind(null, site, t.id)} />
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="pano-bos">{ara ? "Aramaya uyan talep yok." : okunmamis ? "Okunmamış talep yok." : "Henüz talep yok."}</p>
        )}
      </section>
    </>
  );
}
