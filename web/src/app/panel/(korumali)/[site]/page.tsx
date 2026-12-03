import { and, count, desc, eq, gte, sql, sum } from "drizzle-orm";
import Link from "next/link";
import { db } from "@/db";
import { blogYazi, formTalep, tedavi, tedaviKategori } from "@/db/schema";
import { Ikon } from "@/components/panel/Ikon";
import { requireSite } from "@/lib/panel/yetki";
import { tarih } from "@/lib/panel/tarih";
import { siteDomain } from "@/lib/site";

const AYLAR = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];
const RENKLER = ["var(--p-vurgu)", "#E8B4BD", "#38bdf8", "#f59e0b", "#10b981", "#94a3b8"];
const yuzde = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);

export default async function Pano({ params }: PageProps<"/panel/[site]">) {
  const { site } = await requireSite((await params).site);
  const simdi = new Date();
  const altiAyOnce = new Date(simdi.getFullYear(), simdi.getMonth() - 5, 1);
  const otuzGun = new Date(simdi.getTime() - 30 * 864e5);
  const altmisGun = new Date(simdi.getTime() - 60 * 864e5);
  const ay = sql<string>`date_format(${formTalep.olusturma}, '%Y-%m')`;

  const [[talepler], [son30], [onceki30], [t], [b], aylik, kategoriler, sonTalepler] = await Promise.all([
    db.select({ toplam: count(), okunmamis: sum(sql`not ${formTalep.okundu}`) }).from(formTalep).where(eq(formTalep.site, site)),
    db.select({ n: count() }).from(formTalep).where(and(eq(formTalep.site, site), gte(formTalep.olusturma, otuzGun))),
    db.select({ n: count() }).from(formTalep)
      .where(and(eq(formTalep.site, site), gte(formTalep.olusturma, altmisGun), sql`${formTalep.olusturma} < ${otuzGun}`)),
    db.select({ toplam: count(), yayinda: sum(tedavi.yayinda), detay: sum(tedavi.detayYayinda) }).from(tedavi).where(eq(tedavi.site, site)),
    db.select({ toplam: count(), yayinda: sum(sql`${blogYazi.durum} = 'yayinda'`) }).from(blogYazi).where(eq(blogYazi.site, site)),
    db.select({ ay, gelen: count(), okunan: sum(formTalep.okundu) }).from(formTalep)
      .where(and(eq(formTalep.site, site), gte(formTalep.olusturma, altiAyOnce))).groupBy(ay),
    db.select({ ad: tedaviKategori.ad, n: count() }).from(tedavi).innerJoin(tedaviKategori, eq(tedavi.kategoriId, tedaviKategori.id))
      .where(eq(tedavi.site, site)).groupBy(tedaviKategori.id, tedaviKategori.ad).orderBy(desc(count())),
    db.select({ id: formTalep.id, ad: formTalep.ad, islem: formTalep.islem, okundu: formTalep.okundu, olusturma: formTalep.olusturma })
      .from(formTalep).where(eq(formTalep.site, site)).orderBy(desc(formTalep.olusturma), desc(formTalep.id)).limit(5),
  ]);

  const n = (v: unknown) => Number(v ?? 0);
  const yol = `/panel/${site}`;
  const siteAdresi = process.env.NODE_ENV === "production" ? `https://${siteDomain(site)}` : "/";

  // Son 6 ay, talep olmayan aylar 0
  const aylar = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(altiAyOnce.getFullYear(), altiAyOnce.getMonth() + i, 1);
    const anahtar = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const r = aylik.find((x) => x.ay === anahtar);
    return { ad: AYLAR[d.getMonth()], gelen: n(r?.gelen), okunan: n(r?.okunan) };
  });
  const enCok = Math.max(4, ...aylar.map((a) => a.gelen));
  const olcek = Math.ceil(enCok / 4) * 4;

  // Halka grafik: ilk 5 kategori + diğerleri
  const ilk = kategoriler.slice(0, 5);
  const digerN = kategoriler.slice(5).reduce((s, k) => s + k.n, 0);
  const dilimler = digerN ? [...ilk, { ad: "Diğer", n: digerN }] : ilk;
  const tedaviToplam = n(t.toplam);
  const C = 2 * Math.PI * 52;
  const halka = dilimler.map((d, i) => {
    const uz = tedaviToplam ? (d.n / tedaviToplam) * C : 0;
    const once = dilimler.slice(0, i).reduce((s, x) => s + (tedaviToplam ? (x.n / tedaviToplam) * C : 0), 0);
    return { ad: d.ad, renk: RENKLER[i], uz, once };
  });

  const degisim = yuzde(son30.n - onceki30.n, onceki30.n);
  const kartlar = [
    { ad: "Okunmamış talep", deger: n(talepler.okunmamis), alt: `${n(talepler.toplam)} talep toplam`, href: `${yol}/talepler` },
    {
      ad: "Son 30 gün talep", deger: son30.n, href: `${yol}/talepler`,
      rozet: onceki30.n ? { metin: `${degisim >= 0 ? "↑" : "↓"} %${Math.abs(degisim)}`, iyi: degisim >= 0 } : undefined,
      alt: "önceki 30 güne göre",
    },
    { ad: "Yayındaki tedavi", deger: n(t.yayinda), alt: `${tedaviToplam} tedavi toplam`, href: `${yol}/tedaviler` },
    { ad: "Yayındaki blog yazısı", deger: n(b.yayinda), alt: `${n(b.toplam)} yazı toplam`, href: `${yol}/blog` },
  ];
  const hedefler = [
    { ad: "Tedaviler yayında", a: n(t.yayinda), b: tedaviToplam },
    { ad: "Tedavi detay sayfaları", a: n(t.detay), b: tedaviToplam },
    { ad: "Blog yazıları yayında", a: n(b.yayinda), b: n(b.toplam) },
    { ad: "Okunan talepler", a: n(talepler.toplam) - n(talepler.okunmamis), b: n(talepler.toplam) },
  ];

  return (
    <div className="pano">
      <div className="pano-ust-satir">
        <span className="pano-hap">
          <Ikon ad="takvim" boyut={14} />
          {simdi.toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" })}
        </span>
        <div className="pano-eylemler">
          <a className="pano-hap" href={siteAdresi} target="_blank" rel="noopener">
            <Ikon ad="dunya" boyut={14} /> Siteyi görüntüle
          </a>
          <Link className="pano-ana-dugme" href={`${yol}/tedaviler/yeni`}>
            <span aria-hidden="true">+</span> Yeni tedavi
          </Link>
        </div>
      </div>

      <h1 className="gizli">Pano</h1>
      <section className="pano-kartlar" aria-label="Özet">
        {kartlar.map((k) => (
          <div key={k.ad} className="pano-kart">
            <div className="pano-kart-ust">
              <span className="pano-kart-ad">{k.ad}</span>
              <Link href={k.href} className="pano-kose" aria-label={`${k.ad}: ayrıntılar`}>
                <Ikon ad="dis" boyut={11} />
              </Link>
            </div>
            <div className="pano-kart-deger">{k.deger}</div>
            <div className="pano-kart-alt">
              {k.rozet && <span className={k.rozet.iyi ? "pano-iyi" : "pano-kotu"}>{k.rozet.metin}</span>}
              <span>{k.alt}</span>
            </div>
          </div>
        ))}
      </section>

      <div className="pano-satir">
        <section className="pano-blok">
          <div className="pano-blok-ust">
            <h2>Talep akışı</h2>
            <div className="pano-lejant">
              <span><i style={{ background: "var(--p-vurgu)" }} />Gelen</span>
              <span><i style={{ background: "var(--p-vurgu-cubuk)" }} />Okunan</span>
            </div>
            <span className="pano-hap pano-hap--kucuk">Son 6 ay</span>
          </div>
          <div className="pano-grafik">
            <div className="pano-eksen">
              {[4, 3, 2, 1, 0].map((i) => <span key={i}>{(olcek / 4) * i}</span>)}
            </div>
            <div className="pano-cubuklar">
              {aylar.map((a) => (
                <div key={a.ad} className="pano-cubuk-grup" title={`${a.ad}: ${a.gelen} gelen, ${a.okunan} okunan`}>
                  <div className="pano-cubuk-cift">
                    <span className="pano-cubuk" style={{ height: `${(a.gelen / olcek) * 100}%` }} />
                    <span className="pano-cubuk pano-cubuk--acik" style={{ height: `${(a.okunan / olcek) * 100}%` }} />
                  </div>
                  <span className="pano-ay">{a.ad}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="pano-blok">
          <div className="pano-blok-ust">
            <h2>Tedaviler</h2>
            <Link href={`${yol}/tedaviler`} className="pano-kose" aria-label="Tedavilere git"><Ikon ad="dis" boyut={11} /></Link>
          </div>
          <div className="pano-halka-govde">
            <ul className="pano-kategoriler">
              {dilimler.map((d, i) => (
                <li key={d.ad}><i style={{ background: RENKLER[i] }} />{d.ad}</li>
              ))}
            </ul>
            <div className="pano-halka">
              <svg viewBox="0 0 130 130" aria-hidden="true">
                <circle cx="65" cy="65" r="52" fill="none" stroke="#f1f3fa" strokeWidth="14" />
                {halka.map((h) => (
                  <circle key={h.ad} cx="65" cy="65" r="52" fill="none" stroke={h.renk} strokeWidth="14"
                    strokeDasharray={`${Math.max(h.uz - 3, 0)} ${C}`} strokeDashoffset={-h.once} strokeLinecap="round" />
                ))}
              </svg>
              <div className="pano-halka-orta">
                <span>Toplam</span>
                <strong>{tedaviToplam}</strong>
              </div>
            </div>
          </div>
        </section>
      </div>

      <div className="pano-satir">
        <section className="pano-blok">
          <div className="pano-blok-ust">
            <h2>Son talepler</h2>
            <Link href={`${yol}/talepler`} className="pano-hap pano-hap--kucuk">Tümünü gör</Link>
          </div>
          {sonTalepler.length ? (
            <div className="pano-tablo-kap">
              <table className="pano-tablo">
                <thead>
                  <tr><th>TARİH</th><th>AD</th><th>İŞLEM</th><th>DURUM</th></tr>
                </thead>
                <tbody>
                  {sonTalepler.map((r) => (
                    <tr key={r.id}>
                      <td><time dateTime={r.olusturma.toISOString()}>{tarih(r.olusturma)}</time></td>
                      <td className="pano-guclu"><Link href={`${yol}/talepler/${r.id}`} prefetch={false}>{r.ad}</Link></td>
                      <td>{r.islem ?? "—"}</td>
                      <td>{r.okundu ? <span className="panel-rozet">Okundu</span> : <span className="panel-rozet panel-rozet--yeni">Yeni</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="pano-bos">Henüz talep yok.</p>
          )}
        </section>

        <section className="pano-blok">
          <div className="pano-blok-ust">
            <h2>İçerik durumu</h2>
          </div>
          <ul className="pano-hedefler">
            {hedefler.map((h) => {
              const y = yuzde(h.a, h.b);
              return (
                <li key={h.ad}>
                  <div className="pano-hedef-metin"><span>{h.ad}</span><strong>{h.a} / {h.b}</strong></div>
                  <div className="pano-hedef-iz"><div className="pano-hedef-dolu" style={{ width: `${Math.max(y, 8)}%` }}>%{y}</div></div>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </div>
  );
}
