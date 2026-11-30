/* eslint-disable @next/next/no-img-element -- eski sayfanın <img> işaretlemesi birebir korunur */
import { Acilir } from "@/components/doktor/ikonlar";
import { bolum, iki, tamAd, telHref } from "@/components/doktor/yardimci";
import { guncelleme, type TedaviProps } from "./TedaviHero";

const P = ({ x }: { x?: string[] }) => x?.map((p, i) => <p key={i}>{p}</p>);

export function Icerik({ s, t }: TedaviProps) {
  const d = t.tedavi.detay;
  const a = s.ayar;
  const ad = tamAd(s);
  // boş bölüm ve "Bu sayfada" satırı çizilmez
  const bolumler = [
    d.hakkinda?.length && { id: "hakkinda", toc: "İşlem hakkında", h: <>İşlem <em>hakkında</em></>, ic: <P x={d.hakkinda} /> },
    d.uygunluk && {
      id: "kimlere",
      toc: "Kimlere uygun?",
      kart: true,
      h: <>Kimlere <em>uygun?</em></>,
      ic: <><p>{d.uygunluk.giris}</p><ul className="checks">{d.uygunluk.liste.map((x, i) => <li key={i}>{x}</li>)}</ul></>,
    },
    d.surec?.length && {
      id: "surec",
      toc: "Süreç nasıl işler?",
      h: <>Süreç nasıl <em>işler?</em></>,
      ic: <ol className="steps">{d.surec.map((x, i) => <li key={i}><span className="n">{iki(i + 1)}</span><div><h3>{x.baslik}</h3><p>{x.metin}</p></div></li>)}</ol>,
    },
    d.iyilesme?.length && { id: "iyilesme", toc: "İyileşme ve sonrası", h: <>İyileşme ve <em>sonrası</em></>, ic: <P x={d.iyilesme} /> },
    d.sss?.length && {
      id: "sss",
      toc: "Sık sorulan sorular",
      h: <>Sık sorulan <em>sorular</em></>,
      ic: <div className="acc">{d.sss.map((x, i) => <details key={i}><summary><span>{x.soru}</span><span className="chev"><Acilir /></span></summary><div className="answer">{x.cevap}</div></details>)}</div>,
    },
  ].filter((x) => !!x);
  return (
    <div className="sd">
      <div className="sd-in">
        <aside className="sd-side">
          <nav aria-label="Bu sayfada"><p className="toc-h">Bu sayfada</p><ol className="toc">{bolumler.map((b) => <li key={b.id}><a href={`#${b.id}`}>{b.toc}</a></li>)}</ol></nav>
          <div className="dcard">
            <img src={a.foto} alt={ad} loading="lazy" decoding="async" />
            <b>{ad}</b><small>{a.unvan} · {a.kurum}</small>
            <a href={a.randevuUrl} target="_blank" rel="noopener" className="btn-pill btn-pill--fill">Randevu al →</a>
            <a href={bolum("iletisim")} className="btn-pill btn-pill--line">{s.metin.talep}</a>
            <a href={telHref(a.telefon)} className="tel">{a.telefon}</a>
          </div>
        </aside>
        <article className="sd-main">
          {bolumler.map((b) => (
            <section key={b.id} className={"kart" in b ? "sd-sec sd-card" : "sd-sec"} id={b.id}><h2>{b.h}</h2>{b.ic}</section>
          ))}
          <p className="note">Bu sayfadaki süreler ve bilgiler genel bilgilendirme amaçlıdır; kişiden kişiye değişebilir. Size uygun tedavi muayene sonrası belirlenir.</p>
          <div className="author"><img src={a.foto} alt="" loading="lazy" decoding="async" /><div><small>Bu içerik hakkında</small><b>{ad}</b><span>{a.unvan} · Son güncelleme: {guncelleme(t).metin}</span></div></div>
        </article>
      </div>
    </div>
  );
}
