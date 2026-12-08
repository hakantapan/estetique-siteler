import { Asagi, Kapat, Menu, Ok } from "./ikonlar";
import { BLOG, HAKKIMDA, bolum, tedaviHref, type Props } from "./yardimci";

/** `aktif`: eski Hakkımda sayfasındaki gibi menüde o bağlantı seçili görünür. */
export function Nav({ s, aktif }: Props & { aktif?: "hakkimda" | "blog" }) {
  return (
    <div className="nav">
      <div className="nav-inner">
        <a className="logo" href={bolum("hero")}><span className="mark"></span>{s.ayar.ad}</a>
        <div className="menu">
          <details className="mm">
            <summary>İşlemler <Asagi /></summary>
            <div className="mm-panel">
              <div className="mm-cols">
              {s.kategoriler.map((k) => (
                <div className="mm-col" key={k.ad}>
                  <a className="mm-h" href={bolum("hizmetler")}>{k.ad}<Ok /></a>
                  <ul>
                    {k.tedaviler.map((t) => (
                      <li key={t.slug}><a href={tedaviHref(t)}>{t.ad}</a></li>
                    ))}
                  </ul>
                </div>
              ))}
              </div>
              <a className="mm-feat" href={bolum("iletisim")}><small>Öne çıkan</small><b>{s.metin.menuOne.baslik}</b><span>{s.metin.menuOne.metin}</span><i><Ok /></i></a>
            </div>
          </details>
          <a href={HAKKIMDA} className={aktif === "hakkimda" ? "is-current" : undefined}>Hakkımda</a>
          {s.blogVar && <a href={BLOG} className={aktif === "blog" ? "is-current" : undefined}>Blog</a>}
          {s.sss.length > 0 && <a href={bolum("sss")}>SSS</a>}
          <a href={bolum("iletisim")}>İletişim</a>
        </div>
        <div className="nav-right">
          <a href={s.ayar.randevuUrl} target="_blank" rel="noopener" className="nav-cta">Randevu Al</a>
          <button className="menu-toggle" aria-label="Menü" aria-expanded="false" data-mobil-menu>
            <Menu />
          </button>
        </div>
      </div>
    </div>
  );
}

/** Mobil menü; açma/kapama Betikler'de, data-mobil-menu taşıyan her öğe menüyü değiştirir. */
export function MobilMenu({ s }: Props) {
  return (
    <div className="mobile-menu" id="mobileMenu">
      <a className="mobile-menu__brand" href={bolum("hero")} data-mobil-menu><span className="mark"></span>{s.ayar.ad}</a>
      <button className="mobile-menu__close" aria-label="Kapat" data-mobil-menu>
        <Kapat />
      </button>
      <nav>
        <details className="mm-m">
          <summary>İşlemler <Asagi /></summary>
          {s.kategoriler.map((k) => [
            <div className="mm-mcat" key={k.ad}>{k.ad}</div>,
            ...k.tedaviler.map((t) => (
              <a href={tedaviHref(t)} data-mobil-menu key={t.slug}>{t.ad}</a>
            )),
          ])}
        </details>
        <a href={HAKKIMDA} data-mobil-menu>Hakkımda</a>
        {s.blogVar && <a href={BLOG} data-mobil-menu>Blog</a>}
        {s.sss.length > 0 && <a href={bolum("sss")} data-mobil-menu>SSS</a>}
        <a href={bolum("iletisim")} data-mobil-menu>İletişim</a>
      </nav>
      <a href={s.ayar.randevuUrl} target="_blank" rel="noopener" className="mobile-menu__cta" data-mobil-menu>Randevu Al →</a>
    </div>
  );
}
