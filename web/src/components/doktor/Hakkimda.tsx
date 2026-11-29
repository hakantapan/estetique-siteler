/* eslint-disable @next/next/no-img-element -- eski sayfanın <img> işaretlemesi birebir korunur */
import { HAKKIMDA, type Props } from "./yardimci";

type Kayit = { yil: string; baslik: string; guncel: boolean };

function Zaman({ baslik, kayitlar }: { baslik: string; kayitlar: Kayit[] }) {
  return (
    <div className="ab-tl">
      <h3>{baslik}</h3>
      <ol style={{ "--n": kayitlar.length } as React.CSSProperties}>
        {kayitlar.map((k) => (
          <li className={k.guncel ? "now" : undefined} key={k.yil + k.baslik}><b>{k.yil}</b><span>{k.baslik}</span></li>
        ))}
      </ol>
    </div>
  );
}

export function Hakkimda({ s }: Props) {
  const o = s.ozgecmis;
  const ikinci = s.metin.hakkimdaIkinci;
  return (
    <section className="why" id="hakkimda">
      <div className="why-container ab">
        <figure className="ab-photo"><img src={s.metin.foto} alt={s.ayar.ad} loading="lazy" decoding="async" /></figure>
        <div>
          <div className="overline">Hakkımda</div>
          <h2>Merhaba, ben <em>{s.ayar.ad}.</em></h2>
          <p className="lead">{o.tanitim}</p>
          <Zaman baslik="Eğitim" kayitlar={o.egitim} />
          <Zaman baslik="Çalışma hayatı" kayitlar={o.calisma} />
          <p className="ab-lang"><b>Diller:</b> {o.diller.join(" · ")}</p>
          <div className="ab-btns">
            <a href={HAKKIMDA} className="btn-pill btn-pill--fill">Detaylı özgeçmiş →</a>
            {ikinci.dis ? (
              <a href={ikinci.href} className="btn-pill btn-pill--line" target="_blank" rel="noopener">{ikinci.metin}</a>
            ) : (
              <a href={ikinci.href} className="btn-pill btn-pill--line">{ikinci.metin}</a>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
