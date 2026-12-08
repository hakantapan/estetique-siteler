import { Eposta, Onay, Telefon, WhatsApp } from "./ikonlar";
import { POLITIKA, telHref, waHref, type Props } from "./yardimci";

// Telefon alanı (intl-tel-input), çalışma saati ve form gönderimi Betikler'de; hata/başarı kutuları boş gelir, oradan doldurulur.
// name'ler ve method=post: betik yüklenmeden gönderilirse bilgiler adres çubuğuna düşmesin.
export function Iletisim({ s }: Props) {
  const a = s.ayar;
  const wa = waHref(a.whatsapp);
  return (
    <section className="contact" id="iletisim">
      {/* telefon alanı stili yalnız formun olduğu sayfada; React <head>'e taşır */}
      <link rel="stylesheet" precedence="default" href="https://cdn.jsdelivr.net/npm/intl-tel-input@29.5.5/dist/css/intlTelInput.min.css" />
      <div className="contact-inner">
        <div>
          <span className="meta"><span className="dot"></span>Doktor değerlendirmesi · Pzt-Cmt</span>
          <h2>Konsültasyon<br /><em>ücretsiz.</em></h2>
          <p className="lead">Fotoğraflarınızı {a.ad} değerlendirir; size uygun {s.metin.plan} planı ve fiyat aralığı WhatsApp ya da telefonla iletilir. Bilgileriniz gizli tutulur, üçüncü kişilerle paylaşılmaz.</p>
          <div className="channels">
            {wa && (
              <a href={wa} className="channel wa"><div className="icon"><WhatsApp /></div><div className="info"><div className="label">WhatsApp · En hızlı</div><div className="value">{a.whatsapp}</div></div><span className="arr">→</span></a>
            )}
            <a href={telHref(a.telefon)} className="channel phone"><div className="icon"><Telefon /></div><div className="info"><div className="label">Telefon · Pzt-Cmt 09:00-19:00</div><div className="value">{a.telefon}</div></div><span className="arr">→</span></a>
            <a href={`mailto:${a.eposta}`} className="channel email"><div className="icon"><Eposta /></div><div className="info"><div className="label">E-posta · Detaylı sorular için</div><div className="value">{a.eposta}</div></div><span className="arr">→</span></a>
          </div>
          <div className="hours closed" id="hours"><span className="live"></span><span><span id="hoursStatus"></span>Pzt-Cmt 09:00-19:00 · UTC+3</span></div>
        </div>
        <form className="form-card" method="post" noValidate>
          <div className="h"><h3>Ücretsiz konsültasyon<br />talebi</h3><span className="tag">Ücretsiz</span></div>
          <p className="h-sub">Formu doldurun; talebiniz değerlendirildikten sonra size dönüş yapılır.</p>
          <div className="field"><label>Ad Soyad <span className="req">*</span></label><input type="text" name="ad" placeholder="Adınız Soyadınız" required aria-describedby="hata-ad" /><div className="field-err" id="hata-ad" data-hata="ad"></div></div>
          <div className="row-2">
            <div className="field"><label htmlFor="phone">Telefon <span className="req">*</span></label><input type="tel" id="phone" name="telefon" required aria-describedby="hata-telefon" /><div className="field-err" id="hata-telefon" data-hata="telefon"></div></div>
            <div className="field"><label>E-posta</label><input type="email" name="eposta" placeholder="ornek@email.com" aria-describedby="hata-eposta" /><div className="field-err" id="hata-eposta" data-hata="eposta"></div></div>
          </div>
          <div className="field">
            <label htmlFor="islem">İlgilendiğiniz işlem</label>
            <select id="islem" name="islem" defaultValue="" aria-describedby="hata-islem">
              <option value="">Seçiniz (opsiyonel)</option>
              {s.kategoriler.filter((k) => k.tedaviler.length).map((k) => (
                <optgroup key={k.ad} label={k.ad}>
                  {k.tedaviler.map((t) => <option key={t.slug} value={t.ad}>{t.ad}</option>)}
                </optgroup>
              ))}
              <option value="Diğer / emin değilim">Diğer / emin değilim</option>
            </select>
            <div className="field-err" id="hata-islem" data-hata="islem"></div>
          </div>
          <div className="field"><label>Mesajınız (opsiyonel)</label><textarea name="mesaj" placeholder="Beklentilerinizi yazabilirsiniz..." aria-describedby="hata-mesaj"></textarea><div className="field-err" id="hata-mesaj" data-hata="mesaj"></div></div>
          {/* eski yayın düzeni (build_sites.py kvkk_page): aydınlatma ve açık rıza ayrı, ikisi de zorunlu */}
          <div className="consent"><input type="checkbox" id="kvkk" name="kvkk" required aria-describedby="hata-kvkk" /><label htmlFor="kvkk"><a href={POLITIKA.kvkk} data-kvkk-modal="KVKK Aydınlatma Metni">KVKK Aydınlatma Metni</a>&apos;ni okudum ve anladım.</label></div>
          <div className="consent"><input type="checkbox" id="kvkk-riza" name="riza" required aria-describedby="hata-riza" /><label htmlFor="kvkk-riza">Paylaştığım sağlık bilgilerimin ön değerlendirme amacıyla işlenmesine <a href={POLITIKA.acikRiza} data-kvkk-modal="Açık Rıza Metni">Açık Rıza Metni</a> kapsamında açık rıza veriyorum.</label></div>
          <div className="field-err" id="hata-kvkk" data-hata="kvkk"></div>
          <div className="field-err" id="hata-riza" data-hata="riza"></div>
          <div className="hp" aria-hidden="true"><label>Web sitesi<input type="text" name="web" tabIndex={-1} autoComplete="off" /></label></div>
          <div className="form-msg" id="formMesaj" role="status" aria-live="polite"></div>
          <noscript><p className="form-msg" data-durum="hata">Formu göndermek için JavaScript gerekir. Bize telefonla ulaşabilirsiniz.</p></noscript>
          <button type="submit" className="submit">Konsültasyon Talep Et →</button>
          <div className="post-submit"><Onay />BİLGİLERİNİZ GİZLİ TUTULUR · KVKK GÜVENCESİ</div>
        </form>
      </div>
    </section>
  );
}
