import { InstagramDuz, TikTok, YouTube } from "./ikonlar";
import { HAKKIMDA, POLITIKA, bolum, tamAd, tedaviHref, tedaviler, telHref, waHref, type Props } from "./yardimci";

export function Footer({ s }: Props) {
  const a = s.ayar;
  const m = s.metin;
  const wa = waHref(a.whatsapp);
  // slug'lı öğe yayındaki tedaviye bağlanır; silinmiş/yayından kalkmışsa gösterilmez
  const liste = tedaviler(s);
  const hizmetler = a.footerHizmetler.flatMap(({ slug, etiket, populer }) => {
    if (!slug) return [{ ad: etiket, hedef: bolum("hizmetler"), populer }];
    const t = liste.get(slug);
    return t === undefined ? [] : [{ ad: etiket || t.ad, hedef: tedaviHref(t), populer }];
  });
  const sosyal = [
    { url: a.sosyal.instagram, etiket: "Instagram", Ikon: InstagramDuz },
    { url: a.sosyal.tiktok, etiket: "TikTok", Ikon: TikTok },
    { url: a.sosyal.youtube, etiket: "YouTube", Ikon: YouTube },
  ].filter((x) => x.url);
  return (
    <footer className="footer" id="footer">
      <div className="footer-container">
        <div className="footer-top">
          <div className="fbrand">
            <a href={bolum("hero")} className="flogo"><span className="mark"></span>{a.ad}</a>
            <p className="ftag">{m.slogan[0]}<span className="accent">{m.slogan[1]}</span>{m.slogan[2]}</p>
            <p className="fdesc">{tamAd(s)} — {a.unvan}. {m.footerEk}</p>
            <div className="fsocials">
              {sosyal.map(({ url, etiket, Ikon }) => (
                <a href={url} target="_blank" rel="noopener" className="fsoc" aria-label={etiket} key={etiket}><Ikon /></a>
              ))}
            </div>
          </div>
          <div className="fcol"><h4>Hizmetler</h4><ul>
            {hizmetler.map((h) => (
              <li key={h.ad}><a href={h.hedef}>{h.ad}{h.populer && <> <span className="pop">POPÜLER</span></>}</a></li>
            ))}
          </ul></div>
          <div className="fcol"><h4>Sayfa</h4><ul>
            <li><a href={HAKKIMDA}>Hakkımda</a></li><li><a href={bolum("hizmetler")}>Hizmetler</a></li>
            {s.sss.length > 0 && <li><a href={bolum("sss")}>SSS</a></li>}<li><a href={bolum("iletisim")}>İletişim</a></li>
          </ul></div>
          <div className="fcol fcontact"><h4>İletişim</h4><ul>
            <li><span className="l">Muayene</span><span className="v">{a.kurum}<br />{a.adres}</span></li>
            <li><span className="l">Telefon</span><span className="v"><a href={telHref(a.telefon)}>{a.telefon}</a></span></li>
            {wa && <li><span className="l">WhatsApp</span><span className="v"><a href={wa}>{a.whatsapp}</a></span></li>}
            <li><span className="l">E-posta</span><span className="v"><a href={`mailto:${a.eposta}`}>{a.eposta}</a></span></li>
          </ul></div>
        </div>
        <p className="fnote">{a.footerUyari}</p>
        <div className="fbot">
          <div>© {new Date().getFullYear()} {tamAd(s)} · Tüm hakları saklıdır.</div>
          <nav className="flegal">
            <a href={POLITIKA.kvkk} data-kvkk-modal="KVKK Aydınlatma Metni">KVKK</a>
            <a href={POLITIKA.gizlilik} data-kvkk-modal="Gizlilik Politikası">Gizlilik Politikası</a>
            <a href={POLITIKA.cerez} data-kvkk-modal="Çerez Politikası">Çerez Politikası</a>
          </nav>
        </div>
      </div>
    </footer>
  );
}
