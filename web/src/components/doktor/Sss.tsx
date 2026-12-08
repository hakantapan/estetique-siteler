import { Acilir, Telefon, WhatsApp } from "./ikonlar";
import { bolum, telHref, waHref, type Props } from "./yardimci";

export function Sss({ s }: Props) {
  if (!s.sss.length) return null; // soru yoksa bölüm ve bağlantıları gizlenir
  const wa = waHref(s.ayar.whatsapp);
  return (
    <section className="faq" id="sss">
      <div className="faq-container">
        <div className="faq-head">
          <h2>Sıkça sorulan sorular</h2>
          <p>Yanıt aradığınızı bulamadıysanız WhatsApp veya telefonla ulaşabilirsiniz.</p>
        </div>
        <div className="acc">
          {s.sss.map((x, i) => (
            <details open={i === 0} key={x.soru}>
              <summary><span>{i === 0 && <span className="qtag">EN ÇOK</span>}{x.soru}</span><span className="chev"><Acilir /></span></summary>
              {/* cevap tohumdan ya da panelden gelir; panel kayıtta temizSssHtml'den geçirir (yalnız strong, em, a[href]) */}
              <div className="answer" dangerouslySetInnerHTML={{ __html: x.cevap }} />
            </details>
          ))}
        </div>
        {wa && <p className="faq-contact">Sorunuzun cevabı yok mu? <a href={wa}>WhatsApp ile sorun →</a></p>}
      </div>
    </section>
  );
}

export function Cta({ s }: Props) {
  const a = s.ayar;
  const wa = waHref(a.whatsapp);
  return (
    <section className="cta" id="cta">
      <div className="cta-container">
        <div className="cta-overline">Bir adım kaldı</div>
        <h2>Doğal sonuca bir<br /><em>konsültasyon</em> kadar yakın.</h2>
        <p className="cta-lead">Fotoğrafınızı paylaşın; {a.ad} size uygun planı ve fiyat aralığını WhatsApp ya da telefonla iletsin — <strong>abartısız ve dürüst</strong> bir değerlendirmeyle.</p>
        <div className="cta-buttons">
          <a href={bolum("iletisim")} className="cta-btn primary">Ücretsiz konsültasyon →</a>
          {wa && <a href={wa} className="cta-btn wa"><WhatsApp />WhatsApp</a>}
          <a href={telHref(a.telefon)} className="cta-btn ghost"><Telefon />{a.telefon}</a>
        </div>
      </div>
    </section>
  );
}
