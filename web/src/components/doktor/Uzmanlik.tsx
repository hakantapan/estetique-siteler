import { KartCizimi } from "./cizimler";
import { Ok } from "./ikonlar";
import { iki, sayiYazi, tedaviHref, type Props } from "./yardimci";

const RENK = { koyu: "svc--dark", bordo: "svc--accent", acik: "svc--light" } as const;

export function Uzmanlik({ s }: Props) {
  const { kategoriler, metin } = s;
  const toplam = kategoriler.reduce((n, k) => n + k.tedaviler.length, 0);
  return (
    <section className="services" id="hizmetler">
      <div className="services-head">
        <div className="overline">Hizmetler</div>
        <h2>Uzmanlık <em>alanları</em></h2>
        <p>{metin.hizmetAlt.replace("{k}", sayiYazi(kategoriler.length)).replace("{n}", String(toplam))}</p>
      </div>
      <div className={`svc-grid svc-grid--${kategoriler.length}`}>
        {kategoriler.map((k, i) => {
          // ilk geniş kart büyük (iki satır), sonrakiler yatay geniş
          const buyuk = k.genis && i === 0;
          const yatay = k.genis && !buyuk;
          const sinif = yatay ? "art--wide" : buyuk && k.cizim === "vucut" ? "art--vucut" : "art--sm";
          const kartta = k.tedaviler.filter((t) => t.oneCikar);
          const kalan = k.tedaviler.length - kartta.length;
          const birim = metin.birim.kategori?.[k.ad] ?? metin.birim.varsayilan;
          return (
            <article className={`svc ${RENK[k.renk]}${buyuk ? " svc--big" : ""}${yatay ? " svc--wide" : ""}`} key={k.ad}>
              <KartCizimi ad={k.cizim} no={i + 1} sinif={sinif} yakin={!buyuk} />
              <h3>{k.ad}</h3>
              <div className="cnt">{iki(k.tedaviler.length)} {birim}</div>
              {k.aciklama && <p className="desc">{k.aciklama}</p>}
              <ul>
                {kartta.map((t) => (
                  <li key={t.slug}><a href={tedaviHref(t.slug)}><span>{t.ad}</span><Ok /></a></li>
                ))}
                {kalan > 0 && (
                  <li className="more"><a href="#hizmetler" data-open-mm=""><span>+{kalan} işlem daha · tümünü gör</span><Ok /></a></li>
                )}
              </ul>
            </article>
          );
        })}
      </div>
      <div className="svc-foot"><p><strong>{metin.hizmetSon.vurgu}</strong> {metin.hizmetSon.metin}</p><a href="#iletisim" className="more-btn">{metin.hizmetSon.buton}</a></div>
    </section>
  );
}
