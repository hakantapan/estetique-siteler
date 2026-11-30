/* eslint-disable @next/next/no-img-element -- eski sayfanın <img> işaretlemesi birebir korunur */
import { Nav } from "./Nav";
import { HAKKIMDA, bolum, mutlak, tamAd, tedaviHref, tedaviler, type Props } from "./yardimci";

export function Hero({ s }: Props) {
  const h = s.ayar.hero;
  return (
    <section className="hero" id="hero">
      <div className="basefade"></div>
      <div className="grid-bg"></div>
      <div className="glow"></div>
      <Nav s={s} />
      <div className="hero-container">
        <div className="hero-text">
          <div className="overline">{h.ust}</div>
          <h1>{h.baslik} <em>{h.vurgu}</em></h1>
          <p className="sub">{h.alt}</p>
          <div className="ctas">
            <a href={bolum("iletisim")} className="btn btn--primary">Ücretsiz konsültasyon →</a>
            <a href={HAKKIMDA} className="btn btn--ghost">Hakkımda</a>
          </div>
        </div>
        <Portre s={s} />
      </div>
    </section>
  );
}

/** Hero portresi; görseli olmayan tedavi detay sayfası da bunu kullanır. */
export function Portre({ s }: Props) {
  const h = s.ayar.hero;
  return (
    <figure className="hero-portrait">
      <img src={s.ayar.portre} alt={tamAd(s)} fetchPriority="high" decoding="async" />
      <figcaption><strong>{h.deneyim.deger}</strong><span>{h.deneyim.etiket}</span></figcaption>
    </figure>
  );
}

export function OneCikan({ s }: Props) {
  const liste = tedaviler(s);
  // hedef "/tedaviler/<slug>" ise detay yayında mı diye bakılır; yayından kalkmış tedavi iletişime düşer
  const hedef = (h: string) => {
    const slug = /^\/tedaviler\/([\w-]+)$/.exec(h)?.[1];
    return slug === undefined ? mutlak(h) : tedaviHref(liste.get(slug) ?? { slug, detay: false });
  };
  return (
    <section className="feat" aria-label="Öne çıkan tedaviler">
      <ul>
        {s.ayar.oneCikan.map((o) => (
          <li key={o.no}><a href={hedef(o.hedef)}><i>{o.no}</i><b>{o.baslik}</b><span>{o.alt}</span></a></li>
        ))}
      </ul>
    </section>
  );
}
