/* eslint-disable @next/next/no-img-element -- eski sayfanın <img> işaretlemesi birebir korunur */
import { iki } from "@/components/doktor/yardimci";
import type { HakkimdaProps } from "./PageHeader";

const BAYRAK: Record<string, React.ReactNode> = {
  İngilizce: (
    <svg viewBox="0 0 30 20"><rect width="30" height="20" fill="#012169" /><path d="M0 0l30 20M30 0L0 20" stroke="#fff" strokeWidth="3" /><path d="M15 0v20M0 10h30" stroke="#fff" strokeWidth="5" /><path d="M15 0v20M0 10h30" stroke="#C8102E" strokeWidth="3" /></svg>
  ),
  Almanca: (
    <svg viewBox="0 0 30 20"><rect width="30" height="6.67" fill="#000" /><rect y="6.67" width="30" height="6.67" fill="#DD0000" /><rect y="13.33" width="30" height="6.67" fill="#FFCE00" /></svg>
  ),
};

export function Profil({ s }: HakkimdaProps) {
  const h = s.hakkimda;
  const ad = `${h.baslik} ${h.vurgu}`;
  // boş bölümler atlanır, numaralar sıralı kalır
  const bolumler = [
    { ad: "Özgeçmiş", icerik: h.bio && <p className="bio" dangerouslySetInnerHTML={{ __html: h.bio }} /> },
    {
      ad: "Eğitim",
      icerik: h.egitim.length > 0 && (
        <div className="edu">
          {h.egitim.map((e) => (
            <div className="erow" key={e.baslik + e.etiket}>
              <div><div className="t">{e.baslik}</div><div className="s">{e.alt}</div></div>
              <span className="etag">{e.etiket}</span>
            </div>
          ))}
        </div>
      ),
    },
    {
      ad: "İş Deneyimi",
      icerik: h.deneyim.length > 0 && (
        <div className="timeline">
          {h.deneyim.map((d, i) => (
            <div className={d.guncel ? "trow current" : "trow"} key={i}>
              <span className="dot"></span>
              <div className="info"><div className="role">{d.rol}</div><div className="place">{d.yer}</div></div>
              <span className="year">{d.yil}</span>
            </div>
          ))}
        </div>
      ),
    },
    {
      ad: h.ilgi.baslik,
      icerik: h.ilgi.liste.length > 0 && (
        <div className="interests">
          {h.ilgi.liste.map((x) => <div className="irow" key={x}><span className="dot"></span>{x}</div>)}
        </div>
      ),
    },
    {
      ad: "Sertifikalar & Kurslar",
      icerik: h.sertifikalar.length > 0 && (
        <div className="certs">
          {h.sertifikalar.map((c) => <div className="crow" key={c.ad}><span>{c.ad}</span><span className="y">{c.yil}</span></div>)}
        </div>
      ),
    },
    {
      ad: "Yayınlar",
      icerik:
        h.yayinlar.length > 0 &&
        h.yayinlar.map((y) => (
          <div className="pub" key={y.url || y.baslik}>
            <p className="ptitle">&quot;{y.baslik}&quot;</p>
            <p className="pmeta">{y.kunye}{y.url && <> · <a href={y.url} target="_blank" rel="noopener">{y.url.replace(/^https?:\/\//, "")}</a></>}</p>
          </div>
        )),
    },
    {
      ad: "Yabancı Diller",
      icerik: h.diller.length > 0 && (
        <div className="langs">
          {h.diller.map((d) => (
            <span className="langp" key={d}>{BAYRAK[d] && <span className="flag">{BAYRAK[d]}</span>}{d}</span>
          ))}
        </div>
      ),
    },
  ].filter((b) => b.icerik);

  return (
    <section className="profile">
      <div className="profile-inner">
        <aside className="pcard">
          <div className="photo"><img src={s.ayar.foto} alt={ad} /></div>
          <span className="pbadge">{h.rozet}</span>
          <h2 className="pname">{ad}</h2>
          <p className="prole">{h.rol}</p>
          <div className="pfacts">
            {h.bilgiler.map((b) => (
              <div className="pfact" key={b.etiket}><span className="l">{b.etiket}</span><span className="v">{b.deger}</span></div>
            ))}
          </div>
          <a href={s.ayar.randevuUrl} target="_blank" rel="noopener" className="pbtn">Randevu Al <span className="ar">→</span></a>
          {h.eposta && <a href={`mailto:${s.ayar.eposta}`} className="pmail">{s.ayar.eposta}</a>}
        </aside>
        <div className="pcontent">
          {bolumler.map((b, i) => (
            <div className="psec" key={b.ad}>
              <div className="psec-head"><span className="num">{iki(i + 1)}</span><h2>{b.ad}</h2></div>
              {b.icerik}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
