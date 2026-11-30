import type { SiteAyar } from "@/db/schema";
import { siteDomain, type SiteKey } from "@/lib/site";

// scripts/site-parts/{kvkk,acik-riza,gizlilik,cerez-politikasi}.html şablonlarının karşılığı.
// Metinler hukuki taslaktır: yayından önce doktor/hukukçu onayı gerekir.

export type PolitikaTur = "kvkk" | "acik-riza" | "gizlilik" | "cerez-politikasi";

export const POLITIKA_BASLIK: Record<PolitikaTur, string> = {
  kvkk: "KVKK Aydınlatma Metni",
  "acik-riza": "Açık Rıza Metni",
  gizlilik: "Gizlilik Politikası",
  "cerez-politikasi": "Çerez Politikası",
};

export const GUNCELLEME = "30.11.2026";

const UCUNCU_TARAF = "Google Fonts (Google LLC) ve jsDelivr (telefon alanı bileşeni)";

const kacir = (v: string) =>
  v.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Politika sayfasının başlığı ve gövdesi; `govde` güvenli HTML, ayar değerleri kaçırılarak yerleşir. */
export function politikaMetni(tur: PolitikaTur, ayar: SiteAyar, site: SiteKey): { baslik: string; govde: string } {
  const domain = kacir(siteDomain(site));
  const sorumlu = kacir(ayar.kvkk.sorumlu);
  const adres = kacir(ayar.kvkk.adres);
  const eposta = kacir(ayar.kvkk.eposta);
  const kurum = kacir(ayar.kurum);
  const ay = Number(ayar.talepSaklamaAy);
  return { baslik: POLITIKA_BASLIK[tur], govde: GOVDE[tur]({ domain, sorumlu, adres, eposta, kurum, ay, bildirim: ayar.bildirimEpostalari.length > 0 }) };
}

type D = { domain: string; sorumlu: string; adres: string; eposta: string; kurum: string; ay: number; bildirim: boolean };

const GOVDE: Record<PolitikaTur, (d: D) => string> = {
  kvkk: (d) => `<p>Bu metin, 6698 sayılı Kişisel Verilerin Korunması Kanunu'nun ("KVKK") 10. maddesi ve Aydınlatma Yükümlülüğünün Yerine Getirilmesinde Uyulacak Usul ve Esaslar Hakkında Tebliğ uyarınca, <strong>${d.domain}</strong> internet sitesini ziyaret eden ve bu site üzerinden bizimle iletişime geçen kişileri bilgilendirmek amacıyla hazırlanmıştır.</p>

<h2>1. Veri sorumlusu</h2>
<p>Kişisel verileriniz, veri sorumlusu sıfatıyla <strong>${d.sorumlu}</strong> ("Veri Sorumlusu") tarafından işlenmektedir.</p>
<ul>
  <li>Adres: ${d.adres}</li>
  <li>E-posta: ${d.eposta}</li>
</ul>
${d.kurum ? `<p>${d.kurum} bünyesinde aldığınız muayene ve tedavi hizmetlerine ilişkin kişisel verileriniz, ilgili hastane tarafından hastanenin kendi aydınlatma metni kapsamında işlenir. Bu metin yalnızca bu internet sitesi ve sitedeki iletişim kanalları için geçerlidir.</p>` : ""}

<h2>2. İşlenen kişisel verileriniz</h2>
<ul>
  <li><strong>Kimlik:</strong> ad, soyad.</li>
  <li><strong>İletişim:</strong> telefon numarası, e-posta adresi.</li>
  <li><strong>Sağlık verileri (özel nitelikli):</strong> form, WhatsApp veya e-posta yoluyla paylaştığınız şikâyetiniz, ilgilendiğiniz tedavi, fotoğraflarınız ve mesajlarınızdaki sağlık bilgileri.</li>
  <li><strong>Talep ve yazışma bilgileri:</strong> talebinizin içeriği, tercih ettiğiniz iletişim kanalı, yazışma kayıtları.</li>
  <li><strong>İşlem güvenliği:</strong> IP adresi, tarayıcı ve cihaz bilgisi, siteye erişim tarih ve saati.</li>
</ul>

<h2>3. İşleme amaçları</h2>
<ul>
  <li>Konsültasyon ve randevu taleplerinizi almak, yanıtlamak ve sizinle iletişime geçmek,</li>
  <li>Paylaştığınız bilgiler ışığında ön değerlendirme yapmak ve size uygun muayene seçeneklerini bildirmek,</li>
  <li>Talep, öneri ve şikâyetlerinizi takip etmek,</li>
  <li>İnternet sitesinin güvenliğini sağlamak, kötüye kullanımı önlemek ve teknik sorunları gidermek,</li>
  <li>Mevzuattan doğan yükümlülükleri yerine getirmek ve yetkili kurumların taleplerini karşılamak.</li>
</ul>

<h2>4. Toplama yöntemi ve hukuki sebepler</h2>
<p>Kişisel verileriniz; sitedeki formlar, telefon, WhatsApp ve e-posta aracılığıyla sizin tarafınızdan iletilmesiyle, işlem güvenliği verileri ise siteyi ziyaretiniz sırasında sunucu kayıtları aracılığıyla otomatik yollarla toplanır.</p>
<p>Kişisel verileriniz KVKK'nın 5. maddesinin 2. fıkrasında yer alan; bir sözleşmenin kurulması veya ifasıyla doğrudan ilgili olması (c), Veri Sorumlusunun hukuki yükümlülüğünü yerine getirebilmesi (ç), bir hakkın tesisi, kullanılması veya korunması (e) ve temel hak ve özgürlüklerinize zarar vermemek kaydıyla Veri Sorumlusunun meşru menfaati (f) hukuki sebeplerine dayanılarak işlenir.</p>
<p>Sağlık verileriniz, KVKK'nın 6. maddesi uyarınca sır saklama yükümlülüğü altındaki hekim tarafından tıbbi teşhis ve tedavi hizmetlerinin yürütülmesi amacıyla; bu kapsamın dışında kalan hâllerde (örneğin muayeneden önce gönderdiğiniz fotoğrafların ön değerlendirmesi) <a href="/acik-riza">açık rızanıza</a> dayanılarak işlenir.</p>

<h2>5. Kişisel verilerin aktarılması</h2>
<ul>
  <li><strong>Yurt içi:</strong> Kanunen yetkili kamu kurum ve kuruluşlarına, hukuki yükümlülüklerin yerine getirilmesi amacıyla${d.kurum ? `; randevu talebiniz doğrultusunda, randevunuzun oluşturulması amacıyla ilgili hastaneye (${d.kurum})` : ""}.</li>
  <li><strong>Barındırma:</strong> Site, Hostinger altyapısında barındırılmaktadır; sunucu kayıtları ve sitedeki formlarla iletilen bilgiler yurt dışında bulunan sunucularda saklanabilir.</li>
  <li><strong>Üçüncü taraf içerikler:</strong> Sayfalar görüntülenirken aşağıdaki sağlayıcılardan içerik yüklenir ve bu sırada IP adresiniz ile tarayıcı bilgileriniz ilgili sağlayıcıya iletilir: ${UCUNCU_TARAF}.</li>
  <li><strong>WhatsApp:</strong> WhatsApp üzerinden iletişim kurmayı seçmeniz hâlinde yazışmalarınız, yurt dışında yerleşik Meta Platforms altyapısı üzerinden iletilir.</li>
</ul>
<p>Yurt dışına aktarımlar, KVKK'nın 9. maddesi ve ilgili ikincil düzenlemeler çerçevesinde gerçekleştirilir.</p>

<h2>6. Saklama süresi</h2>
<p>Sitedeki formla ilettiğiniz talepler, sitenin sunucusundaki veritabanına kaydedilir ve ${d.ay} ay sonra silinir.${d.bildirim ? " Talebinizin bildirimi, yanıtlanabilmesi için Veri Sorumlusunun belirlediği e-posta adres(ler)ine gönderilir." : ""} Kayıtlı talepleri yalnızca sitenin yönetim paneline giriş yapan yetkili kişiler görebilir.</p>
<p>Diğer kişisel verileriniz, işleme amacının gerektirdiği süre ve ilgili mevzuatta öngörülen saklama süreleri boyunca saklanır; bu sürelerin sona ermesiyle silinir, yok edilir veya anonim hâle getirilir.</p>

<h2>7. Haklarınız</h2>
<p>KVKK'nın 11. maddesi uyarınca Veri Sorumlusuna başvurarak;</p>
<ul>
  <li>kişisel verilerinizin işlenip işlenmediğini öğrenme,</li>
  <li>işlenmişse buna ilişkin bilgi talep etme,</li>
  <li>işlenme amacını ve amacına uygun kullanılıp kullanılmadığını öğrenme,</li>
  <li>yurt içinde veya yurt dışında aktarıldığı üçüncü kişileri bilme,</li>
  <li>eksik veya yanlış işlenmişse düzeltilmesini isteme,</li>
  <li>KVKK'nın 7. maddesindeki şartlar çerçevesinde silinmesini veya yok edilmesini isteme,</li>
  <li>düzeltme, silme veya yok etme işlemlerinin aktarıldığı üçüncü kişilere bildirilmesini isteme,</li>
  <li>münhasıran otomatik sistemlerle analiz edilmesi suretiyle aleyhinize bir sonucun ortaya çıkmasına itiraz etme,</li>
  <li>kanuna aykırı işlenmesi sebebiyle zarara uğramanız hâlinde zararın giderilmesini talep etme</li>
</ul>
<p>haklarına sahipsiniz.</p>

<h2>8. Başvuru yolu</h2>
<p>Taleplerinizi, Veri Sorumlusuna Başvuru Usul ve Esasları Hakkında Tebliğ'e uygun olarak; kimliğinizi tespit edici bilgilerle birlikte yazılı olarak yukarıdaki adrese iletebilir ya da daha önce bize bildirdiğiniz ve sistemimizde kayıtlı olan e-posta adresinizden ${d.eposta} adresine gönderebilirsiniz. Başvurunuz, talebin niteliğine göre en geç otuz gün içinde ücretsiz olarak sonuçlandırılır; işlemin ayrıca bir maliyet gerektirmesi hâlinde Kişisel Verileri Koruma Kurulunca belirlenen tarifedeki ücret alınabilir.</p>
`,

  "acik-riza": (d) => `<p><a href="/kvkk">KVKK Aydınlatma Metni</a>'ni okudum ve anladım. 6698 sayılı Kişisel Verilerin Korunması Kanunu kapsamında, aşağıdaki işlemler için <strong>${d.sorumlu}</strong> tarafından kişisel verilerimin işlenmesine özgür irademle açık rıza veriyorum:</p>
<ul>
  <li>Muayeneden önce site formu, WhatsApp veya e-posta yoluyla paylaştığım fotoğraflarımın ve sağlık bilgilerimin, ön değerlendirme yapılması ve bana uygun muayene ve tedavi seçeneklerinin bildirilmesi amacıyla işlenmesine,</li>
  <li>WhatsApp üzerinden iletişim kurmayı seçmem hâlinde, yazışmalarımın ve paylaştığım içeriklerin yurt dışında yerleşik Meta Platforms altyapısı üzerinden aktarılmasına.</li>
</ul>

<h2>Açık rızanızı geri almak</h2>
<p>Açık rızanızı dilediğiniz zaman ${d.eposta} adresine bildirerek geri alabilirsiniz. Geri alma, o tarihe kadar yapılmış işlemlerin hukuka uygunluğunu etkilemez.</p>
<p>Açık rıza vermemeniz, muayene için doğrudan randevu almanıza engel değildir.</p>
`,

  gizlilik: (d) => `<p>Bu politika, <strong>${d.domain}</strong> sitesini kullanırken paylaştığınız bilgilerin nasıl korunduğunu özetler. Kişisel verilerinizin hangi amaç ve hukuki sebeplerle işlendiğini ayrıntılı olarak <a href="/kvkk">KVKK Aydınlatma Metni</a>'nde bulabilirsiniz.</p>

<h2>Topladığımız bilgiler</h2>
<p>Yalnızca bizimle iletişime geçtiğinizde paylaştığınız bilgileri (ad, telefon, e-posta, talebiniz ve paylaştığınız sağlık bilgileri) ve siteyi ziyaretiniz sırasında sunucu tarafından otomatik tutulan teknik kayıtları (IP adresi, tarayıcı bilgisi, erişim zamanı) işleriz. Sitede reklam veya takip çerezi kullanılmaz; ayrıntılar <a href="/cerez-politikasi">Çerez Politikası</a>'ndadır.</p>

<h2>Bilgilerinizi nasıl koruyoruz?</h2>
<ul>
  <li>Siteyle aranızdaki tüm bağlantılar HTTPS (SSL/TLS) ile şifrelenir; şifresiz bağlantılar otomatik olarak güvenli bağlantıya yönlendirilir.</li>
  <li>Tarayıcınıza, sitenin başka sitelerin içine gizlice yerleştirilmesini ve izin verilmeyen kaynaklardan kod çalıştırılmasını engelleyen güvenlik başlıkları gönderilir.</li>
  <li>Sunucudaki dizin listeleme ve gizli yapılandırma dosyalarına erişim kapalıdır.</li>
  <li>Formla ilettiğiniz talepler sitenin sunucusundaki veritabanında ${d.ay} ay saklanır ve yönetim panelinde yalnızca giriş yapan yetkili kişilerce görülür; bilgileriniz pazarlama amacıyla üçüncü kişilerle paylaşılmaz.</li>
</ul>

<h2>Diğer sitelere bağlantılar</h2>
<p>Sitemizde WhatsApp ve hastane siteleri gibi üçüncü taraf sitelere bağlantılar bulunur. Bu sitelere geçtiğinizde ilgili sitenin gizlilik politikası geçerlidir.</p>

<h2>18 yaş altı kullanıcılar</h2>
<p>18 yaşından küçükler adına yapılacak başvuruların veli veya vasi tarafından yapılmasını rica ederiz.</p>

<h2>Değişiklikler ve iletişim</h2>
<p>Bu politika gerektiğinde güncellenir; güncel sürüm her zaman bu sayfada yer alır. Sorularınız için ${d.eposta} adresine yazabilirsiniz.</p>
`,

  "cerez-politikasi": (d) => `<p>Bu politika, <strong>${d.domain}</strong> sitesinin tarayıcınızda hangi bilgileri sakladığını ve sayfalar görüntülenirken hangi üçüncü taraf hizmetlerin kullanıldığını açıklar.</p>

<h2>Çerez nedir?</h2>
<p>Çerezler, ziyaret ettiğiniz siteler tarafından tarayıcınıza kaydedilen küçük metin dosyalarıdır. Benzer amaçla tarayıcının yerel depolama alanı (localStorage) da kullanılabilir.</p>

<h2>Bu sitede kullanılanlar</h2>
<ul>
  <li><strong>Reklam, analiz veya takip çerezi kullanılmaz.</strong> Site, ziyaretçilerin tarayıcısına çerez yazmaz.</li>
  <li><strong>Zorunlu yerel depolama:</strong> Kişisel veriler ve çerezler bilgilendirmesini gördüğünüzü hatırlamak için tarayıcınıza <code>kvkk-bilgi-v1</code> adlı bir kayıt yazılır. Bu kayıt yalnızca tarih bilgisi içerir, kişisel veri içermez ve siz silene kadar tarayıcınızda kalır.</li>
  <li><strong>Zorunlu oturum çerezi (yalnızca yönetim paneli):</strong> Sitenin yönetim paneline giriş yapan yetkili kullanıcıların oturumunu sürdürmek için <code>oturum</code> adlı zorunlu bir çerez yazılır. Bu çerez 30 gün sonra ya da çıkış yapıldığında geçersiz olur; site ziyaretçilerine yazılmaz.</li>
</ul>

<h2>Üçüncü taraf içerikler</h2>
<p>Sayfalar görüntülenirken şu sağlayıcılardan içerik yüklenir: ${UCUNCU_TARAF}. Bu sırada IP adresiniz ve tarayıcı bilgileriniz ilgili sağlayıcıya iletilir; bu sağlayıcıların kendi gizlilik politikaları geçerlidir.</p>

<h2>Tercihlerinizi yönetmek</h2>
<p>Tarayıcınızın ayarlarından bu siteye ait çerezleri ve site verilerini dilediğiniz zaman silebilir veya engelleyebilirsiniz. Yerel depolama kaydını silerseniz bilgilendirme bir sonraki ziyaretinizde yeniden gösterilir.</p>

<h2>Değişiklikler</h2>
<p>İleride analiz veya pazarlama amaçlı çerez kullanılması gerekirse, bu çerezler yalnızca önceden onayınız alınarak etkinleştirilir ve bu politika güncellenir.</p>
`,
};
