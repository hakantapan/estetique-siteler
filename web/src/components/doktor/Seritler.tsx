/* eslint-disable @next/next/no-img-element -- eski sayfanın <img> işaretlemesi birebir korunur */
import { Instagram as InstagramIkon, Ok, Onceki, Sonraki, Tirnak } from "./ikonlar";
import { bolum, type Props } from "./yardimci";

// Kayan kart şeritleri; oklar ve ilerleme çizgisi Betikler'de ([data-rail]).
function Oklar() {
  return (
    <div className="rnav"><div className="rbar"><i></i></div><button type="button" aria-label="Önceki"><Onceki /></button><button type="button" aria-label="Sonraki"><Sonraki /></button></div>
  );
}

export function Instagram({ s }: Props) {
  const url = s.ayar.sosyal.instagram;
  const hesap = url.replace(/^https?:\/\/(www\.)?instagram\.com\//, "").replace(/\/.*$/, "");
  return (
    <section className="rsec" id="instagram" data-rail="">
      <div className="rsec-in">
        <div className="rhead">
          <div><h2>Instagram videolarım</h2><p>Merak edilen konular üzerine kısa bilgilendirme videoları.</p></div>
          {url && <a className="rlink" href={url} target="_blank" rel="noopener"><InstagramIkon />@{hesap}<span className="go"><Ok /></span></a>}
        </div>
        <div className="rail">
          {s.videolar.map((v) => (
            <a className="vcard" href={v.url} target="_blank" rel="noopener" key={v.url}>
              <span className={v.kapak ? "vis vis--cov" : "vis"}>
                {v.kapak && <img src={v.kapak} alt={v.baslik} loading="lazy" decoding="async" />}
                <span className="vtag"><InstagramIkon />Reels</span><span className="vplay"></span>
              </span>
              <span className="vcap">{v.baslik}</span><span className="vgo"><InstagramIkon />Instagram&apos;da izle <Ok /></span>
            </a>
          ))}
        </div>
        <Oklar />
      </div>
    </section>
  );
}

export function Konular({ s }: Props) {
  return (
    <section className="rsec rsec--dark" id="konular" data-rail="">
      <div className="rsec-in">
        <div className="rhead">
          <div><h2>Sık sorulan konular</h2><p>Muayenede en çok sorulan sorulardan bazıları.</p></div>
          {s.sss.length > 0 && <a className="rlink" href={bolum("sss")}>Tüm sorular<span className="go"><Ok /></span></a>}
        </div>
        <div className="rail">
          {s.konular.map((k) => (
            <a className="tcard" href={bolum("iletisim")} key={k.soru}><Tirnak /><h3>{k.soru}</h3><p>{k.cevap}</p><span className="tfoot">Bilgi alın<i><Ok /></i></span></a>
          ))}
        </div>
        <Oklar />
      </div>
    </section>
  );
}
