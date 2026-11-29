# Next.js'e geçiş ve yönetim paneli — tasarım

Tarih: 2026-11-30 · Durum: onaylandı (2026-11-30)

## Amaç ve neden

Üç site (scarletklinik.com, opdrjehatkizilkan.com, dermatologbetulkizilkan.com) bugün elle yazılmış düz HTML. Her içerik değişikliği (tedavi ekleme, telefon, hastane, video, SSS) kodda elle yapılıyor. Hedef: içerik bir yönetim panelinden değişsin, kod GitHub'da dursun, site Hostinger Business/Cloud paketinde Node.js uygulaması olarak çalışsın.

## Hedefler

1. Üç site tek Next.js uygulamasından, bugünkü görünümle birebir aynı şekilde yayınlanır.
2. Tek panelden üç sitenin içeriği yönetilir: tedaviler, genel ayarlar, blog, SSS, sık sorulan konular, Instagram videoları, hakkımda bilgileri, form talepleri.
3. Jehat ve Betül aynı şablondan çıkar; tasarım değişikliği ikisine birden yansır.
4. Kod GitHub'da; `main` dalına yükleme siteyi günceller.

## Kapsam dışı

- Tasarımın yenilenmesi. Görünüm bugünkü HTML'den taşınır, yeniden tasarlanmaz.
- Panelden sayfa düzeni ya da bölüm sırası değiştirme (sayfa oluşturucu yok).
- Çoklu dil, online ödeme, randevu sistemi (randevu hastane sitesine gitmeye devam eder).
- Hazır CMS (Grav ve Instatic daha önce denendi ve bırakıldı).

## Olmaması gerekenler

- Hasta yorumu, puan, değerlendirme rozeti: sitede de panelde de yok. Böyle bir modül eklenmez.
- İçerik taşınırken kayıp: bugünkü her metin, link ve görsel yeni sitede aynen bulunur.
- Yayındaki URL'lerin kırılması: eski `.html` adresleri yeni adreslere kalıcı yönlenir.
- Panelin girişsiz erişilebilmesi ya da bir sitenin editörünün başka siteyi değiştirebilmesi.

## Kısıtlar

- Barındırma: Hostinger Business/Cloud, Node.js uygulaması, MySQL. Node 20+.
- Üç alan adı tek uygulamaya bağlanamıyorsa aynı kod üç site olarak yüklenir ve tek veritabanını kullanır; kod buna göre alan adından bağımsız yazılır (aşağıda).
- KVKK: aydınlatma, açık rıza, gizlilik ve çerez sayfaları ile çerez penceresi korunur. Form verisi kişisel veridir.
- Sağlık tanıtımı: footer'daki uyarı metni tüm sayfalarda kalır.

## Yaklaşımlar

1. **Tek uygulama, tek panel, MySQL** — seçilen. Tek kod, tek giriş, eşitlik şablonla sağlanır. Eksisi: bir hata üç siteyi etkiler.
2. Üç ayrı uygulama ve panel — reddedildi: iş iki katı, üç giriş.
3. Veritabanısız, içerik GitHub dosyalarında — reddedildi: her kayıtta 1-2 dakika derleme, blog yazımı ve görsel yükleme zor.

Kullanıcı 1. yolu seçti (2026-11-30).

## Mimari

Aşağıdaki teknik seçimler kullanıcının değil, tasarımı yazanın kararıdır.

- **Çatı:** Next.js (App Router), TypeScript. Depo kökü `web/` klasörü; mevcut HTML dosyaları taşıma bitene kadar referans olarak yerinde kalır.
- **Stil:** Mevcut CSS olduğu gibi taşınır (site başına bir stil dosyası + ortak parçalar). Tailwind ya da bileşen kütüphanesi eklenmez; birebir görünümün en kısa yolu bu. Panel kendi sade stilini kullanır.
- **Site seçimi:** İstek başlığındaki alan adı → site (`scarlet` | `jehat` | `betul`). `SITE` ortam değişkeni verilmişse o kullanılır (üç ayrı yükleme ve yerel geliştirme için). Yerelde `jehat.localhost:3000` gibi adresler de çalışır.
- **Veritabanı:** MySQL, Drizzle ORM + `mysql2`. Şema göçleri depoda.
- **Giriş:** E-posta + parola. Parola Node'un `scrypt`'i ile saklanır; oturum veritabanında, `httpOnly` çerezle. Roller: `yonetici` (her şey, kullanıcılar dahil) ve `editor` (atandığı sitelerin içeriği). Hatalı giriş denemeleri sınırlanır. İlk yönetici bir komutla oluşturulur.
- **Panel adresi:** Her alan adında `/panel`. Arama motorlarına kapalı.
- **Görseller:** Panelden yüklenenler derleme klasörünün dışında, ortam değişkeniyle verilen kalıcı bir klasöre yazılır; `sharp` ile WebP'ye çevrilip boyutlandırılır. Yalnızca görsel türleri kabul edilir, boyut sınırı vardır. Görsel adresleri `MEDIA_BASE_URL` ortam değişkeninden üretilir; üç ayrı yüklemede yükleme klasörü tek bir alan adından sunulur ve diğerleri oraya işaret eder.
- **Zengin metin:** Yalnızca blog gövdesi için Tiptap (tedavi detay sayfası yapılandırılmış alanlardan oluşur); kaydedilen HTML sunucuda izin listesiyle temizlenir.
- **Önbellek:** Sayfalar statik üretilir, panelde kayıt yapılınca ilgili sayfalar yenilenir (`revalidateTag`). Üç ayrı yükleme durumunda diğer yüklemeler bu sinyali almaz; bu yüzden her sayfada ayrıca 60 saniyelik süreli yenileme vardır. Değişiklik en geç 1 dakikada her sitede görünür.
- **Güvenlik başlıkları:** Bugünkü `.htaccess` içindeki CSP ve diğer başlıklar `next.config` üzerinden verilir.
- **Bakım modu:** Site başına panelden açılıp kapanır; açıkken KVKK sayfaları ve `/panel` dışındaki her adres 503 bakım sayfası döner. Scarlet bakımda başlar.

## İçerik modeli

Her kayıt bir siteye bağlıdır.

| Tablo | İçerik |
|---|---|
| `site_ayar` | Ad, unvan, telefon, WhatsApp, e-posta, adres, kurum, randevu linki, sosyal linkler, hero metinleri ve deneyim kartı, öne çıkan 4 tedavi, footer uyarısı, KVKK veri sorumlusu bilgileri, varsayılan SEO, bakım modu |
| `tedavi_kategori` | Ad, açıklama, sıra, kart rengi, çizim (koddaki hazır çizimlerden seçilir) |
| `tedavi` | Ad, slug, kategori, sıra, ana sayfada öne çıkar mı, kısa açıklama, kapak görseli, SEO, yayında mı. Detay sayfası alanları (hepsi isteğe bağlı): "Kısaca" bilgi listesi, hakkında paragrafları, kimlere uygun listesi, numaralı süreç adımları, iyileşme, tedaviye özel SSS, "detay sayfası yayında" anahtarı |
| `sss` | Soru, cevap, sıra |
| `konu` | "Sık sorulan konular" kartı: soru, kısa cevap, sıra |
| `video` | Instagram linki, başlık, kapak görseli, sıra |
| `ozgecmis` | Hakkımda: tanıtım metni, eğitim ve çalışma kayıtları (yıl, başlık, güncel mi), diller, sertifikalar |
| `blog_yazi` | Başlık, slug, özet, gövde, kapak, kategori, yazar, durum (taslak/yayında), yayın tarihi, SEO |
| `blog_kategori` | Ad, slug |
| `form_talep` | Ad, telefon, e-posta, ilgilendiği işlem, mesaj, KVKK onayı, tarih, okundu mu |
| `medya` | Yüklenen dosyalar |
| `kullanici`, `oturum` | Giriş |

Scarlet'in tedavileri kendi kayıtlarıdır (site = scarlet; 6 sekme = 6 kategori, "nedir" metni = kısa açıklama); doktor sitelerinin kayıtlarından türetilmez. Scarlet'teki doktor kartları ise doktor sitelerinin ayarlarından okunur; böylece bugünkü eski hastane adları (Liv, Academic) kendiliğinden düzelir. Scarlet'in metinleri olduğu gibi taşınır; açılmayan Unsplash küçük görselleri taşınmaz, satırlar görselsiz kalır. Scarlet bakım modunda kalır.

## Sayfalar

- Doktor siteleri: `/` (ana sayfa), `/hakkimda`, `/tedaviler/[slug]`, `/blog`, `/blog/[slug]`, KVKK sayfaları.
- Scarlet: `/`, `/hakkimizda`, `/blog`, `/blog/[slug]`, KVKK sayfaları.
- Her sitede `sitemap.xml`, `robots.txt`, 404.
- Detay sayfası şablonu ve alanları depodaki `scripts/hizmet_sayfalari.py` ve `jehat-kizilkan/_onizleme.html` taslağından alınır (JSON-LD dahil). Bugün hiçbir tedavinin detay içeriği yok. "Detay sayfası yayında" kapalı olan tedavi, bugünkü gibi iletişim formuna gider ve site haritasına girmez; boş sayfa yayınlanmaz. İçerik panelden girildikçe sayfalar açılır.
- Yönlendirmeler: `/doktor-jehat-kizilkan.html` → `/hakkimda`, `/hakkimizda.html` → `/hakkimizda`, `/kvkk.html` → `/kvkk` ve benzerleri.

## Panel

Sol menü: Pano · Tedaviler · Blog · SSS ve Konular · Instagram · Hakkımda · Form talepleri · Medya · Site ayarları · Kullanıcılar. Üstte site seçici.

- Listelerde sürükleyerek sıralama, taslak/yayında anahtarı, silmeden önce onay.
- Blog ve tedavi düzenlemede önizleme.
- Form talepleri: liste, okundu işareti, CSV dışa aktarma. Yeni talepte site e-postasına bildirim (SMTP ayarı varsa).
- Arayüz Türkçe.

## İletişim formu

Bugün formlar hiçbir yere göndermiyor. Yeni sitede form talebi veritabanına yazılır ve panelde görünür. Sunucuda doğrulama, KVKK onay kutusu zorunlu, basit istek sınırı ve gizli alanla spam önlemi.

## KVKK metinleri

Bugünkü metinler hiçbir yere veri göndermeyen formlar için yazıldı. Yeni sitede talepler veritabanına yazılıyor, e-postayla bildiriliyor ve panel oturum çerezi kullanılıyor; metinler buna göre güncellenir. Metinler kodda şablon olarak durur, değişken kısımlar (veri sorumlusu, adres, e-posta, kurum) site ayarlarından gelir; panelden serbest düzenlenmez. Güncellenen taslağı tasarımı yazan hazırlar; yayından önce doktorların ya da hukuk danışmanının onayı gerekir. Form talepleri saklama süresi dolunca kendiliğinden silinir (süre: açık soru 4). Scarlet'in veri sorumlusu bilgileri eksik olduğu sürece Scarlet'in formu açılmaz.

## Taşıma

1. Mevcut HTML'den içerik bir kez tohum betiğiyle veritabanına aktarılır (tedaviler, SSS, konular, videolar, özgeçmiş, ayarlar).
2. Görseller `public/` altına taşınır; çizimler bileşen olarak kodda kalır.
3. Her sayfa eski sürümle yan yana karşılaştırılır (masaüstü ve telefon).
4. `scripts/build_sites.py` ve ZIP akışı, yeni site yayına girince kaldırılır.

## Sıra

1. İskelet: uygulama, veritabanı, giriş, site seçimi.
2. Doktor şablonu + Jehat ve Betül ana sayfaları (veritabanından).
3. Hakkımda, tedavi detay, KVKK sayfaları, yönlendirmeler, bakım modu.
4. Scarlet sayfaları.
5. Panel modülleri: ayarlar → tedaviler → SSS/konular/video → hakkımda → form talepleri → medya → kullanıcılar.
6. Blog (panel + site).
7. GitHub deposu, Hostinger'a yükleme, alan adları.

## Doğrulama

- Otomatik: giriş ve yetki, site seçimi, HTML temizleme, form doğrulama için birer küçük test; her sitenin ana sayfaları için tarayıcıda açılış testi.
- Elle: eski ve yeni sayfaların yan yana karşılaştırması.

## Yapana bırakılanlar

Klasör düzeni, bileşen sınırları, panelin görsel ayrıntıları, tohum betiğinin HTML'i nasıl okuyacağı, test araçları.

## Varsayılan kararlar (kullanıcı onayladı, 2026-11-30; dört soru cevapsız kaldı, bu varsayılanlarla ilerleniyor, sonradan değiştirilebilir)

1. Panel kullanıcıları: yönetici ve editör rolleri kurulur; editör yalnızca atandığı sitelerin içeriğini görür. Kimin hangi rolde olacağı panelden belirlenir.
2. Blog: her sitenin kendi blogu vardır (kayıtlar siteye bağlı).
3. Form bildirimi: talep, o sitenin ayarlardaki e-posta adresine gider; ayarlardan ek adres eklenebilir.
4. Saklama: form talepleri 12 ay sonra kendiliğinden silinir; süre ayarlardan değiştirilebilir.
