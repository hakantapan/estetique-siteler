# Plan 1 — sonraki planlara devredilen maddeler

> **KAPANDI — 2026-12-08.** Doktor siteleri (Jehat, Betül) Hostinger'da canlı; bu belge artık yalnız kayıt. Aşağıdaki maddeler kod ve canlı ortamla karşılaştırıldı.
>
> **Yapıldı (doğrulandı):** SSS/`bio` kayıtta `sanitize-html` ile temizleniyor (`lib/panel/temizle.ts`); panel sayfaları ve tüm server action'lar `requireSite`/`requireYonetici` çağırıyor; talep saklama + oturum/`giris_deneme` temizliği `POST /api/temizlik` ve Hostinger cron'u (her gün 03:00, uid `KlhMXOZnUm`); SMTP bildirimi (her sitenin `bildirim@` hesabı, canlıda e-posta geldi); `UPLOAD_DIR` dağıtım dışında (`/home/u867451640/domains/uploads`); `jsonKolon` gerçek MariaDB'de çalışıyor; HTTP→HTTPS yönlendirmesi `.htaccess`'te; `form_talep(site, olusturma)` ve `oturum(bitis)` indeksleri; kategori birimi `tedavi_kategori.birim`'de; `METIN` panelden düzenlenebilir (`site_ayar.metin`); kayıtta `yenile(site)`; bakım alanı onay kutusundan boolean; tedavi detay sayfası `seoAciklama`'yı meta açıklamada kullanıyor; tedavi güncelleme tarihi panelden (boşsa 2026-11-30); oturum kimliği sha256 ile saklanıyor; girişli kullanıcı giriş sayfasından panele yönlenir; `SESSION_SECRET` `.env.example`'dan kalktı; blog modülü ve Tiptap editörü.
>
> **Açık kalan küçükler (engel değil, ayrı iş açılırsa):**
> - Tedavi JSON-LD `description` hâlâ `kisaAciklama` (`TedaviHero.tsx`); `seoAciklama` doluysa onu kullanmalı.
> - İletişim formunda `islem` seçim kutusu yok (API alanı kabul ediyor).
> - Hız sınırı `x-forwarded-for` ilk değerine bağlı; Hostinger vekilinin başlığı ezip ezmediği canlıda denenmedi. Giriş kilidi canlı denemesi de bekliyor.
> - Instagram adresi yol türünü (`/p|reel|tv/`) denetlemiyor; `siraKaydet` kimlik listesine üst sınır yok; talep listesinde sayfalama yok.
> - intl-tel-input CSS'i form olmayan sayfalarda da yükleniyor.
> - Kullanıcı kendi parolasını değiştiremiyor; geçici parola e-postayla gitmiyor.
>
> **Scarlet bölümü açık:** kullanıcı erteledi (`nextjs-scarlet` dalı); aşağıdaki Scarlet maddeleri o iş başlayınca geçerli.

Plan 1'in (`2026-11-30-nextjs-temel.md`) görev incelemeleri ve son bütün incelemesinden kalan, bilerek ertelenmiş işler. Her madde sahibi olan plana eklenmeli.

## Plan 2 (Hakkımda, tedavi detay, KVKK, yönlendirmeler, bakım, güvenlik başlıkları)
- **Kapandı** (branch `nextjs-sayfalar`). Aşağıdakiler tamamlanmış işlerin kaydı; yapılmayanlar Plan 3–5'e taşındı.
- `/kvkk` ve diğer politika rotaları (SSS cevabı ve bakım sayfası zaten `/kvkk`'ya bağlanıyor); doktor footer'ındaki `href="#"` politika linkleri.
- CSP: `cdn.jsdelivr.net` script ve style için izinli olmalı (intl-tel-input dinamik `import()` ile yükleniyor).
- `tedavi.kapak` boş; `img/<site>/tedavi/` görselleri kopyalanıp tohumlanmalı. Detay içeriği eski `jehat-kizilkan/<slug>.html` ve `betul-kizilkan/<slug>.html` sayfalarından tohumlanacak (başka bir oturum bu sayfaları şu an düzenliyor; o iş bitince).
- Tohumda boş diziyle `values([])` çağrısı drizzle'da hata verir; boş listeler için koruma.
- Proxy için `x-site` sahteleme testi; `getSiteKey` testi.
- Küçükler: vitest config'teki çıplak `catch` yalnız ENOENT'i yutmalı; `seed.test` boş değer kontrolleri `toBeTruthy`; form 10 KB content-length yolu ve `x-real-ip` testleri; route catch bloğunda `instanceof Error` koruması.

## Scarlet (ertelendi, `nextjs-scarlet` dalı)
- Kullanıcı 2026-12-01'de erteledi (eski adı "Plan 3"). Scarlet panelde de yok: `PANEL_SITELERI = ["jehat", "betul"]`; site seçicisi, kullanıcı site atamaları ve talep saklama/bildirim yalnız bu iki siteyi kapsar. Scarlet gelince panele eklenmeli (kullanıcı formundaki site kutuları, `izinliSiteler`, `/api/talep` saklama/bildirim).
- Scarlet Hakkımızda için `img/klinik-*.webp` (5 dosya, ~6.3 MB) `web/public/img/scarlet/` altına kopyalanmalı.
- Scarlet `site_ayar` kaydı gelince bakım sayfası footer'ındaki politika linkleri (`/kvkk` vb.) çalışır; o zamana kadar 404.
- Scarlet'in eski `.html` adres haritası (`next.config.ts` `ESKI_SAYFALAR`'da yalnız `/hakkimizda.html` var; genel `/:slug.html` kuralı `/tedaviler/:slug`'a gider, Scarlet'te karşılığı yok).

## Plan 4 (Panel modülleri)
- **Kapandı** (branch `nextjs-panel`, plan `2026-12-01-nextjs-panel.md`). Aşağıdakiler tamamlanmış işlerin kaydı; yapılmayanlar (JSON-LD açıklaması, `islem` alanı, zamanlanmış saklama işi) Plan 5'e taşındı.
- **Zorunlu:** SSS cevabı HTML olarak basılıyor (`Sss.tsx`); panelden kayıtta izin listesiyle temizlenmeli (strong, em, a[href] yalnız http/https/göreli).
- **Zorunlu:** Hakkımda `bio` (`ozgecmis.veri.sayfa.bio`) `dangerouslySetInnerHTML` ile basılıyor; panelden kayıtta yalnız `<strong>` izinli temizleme.
- **Zorunlu:** form talepleri `talepSaklamaAy` ay sonra silinmeli; KVKK ve Gizlilik metni bunu vaat ediyor, şu an silme işi yok.
- E-posta bildirimi (`bildirimEpostalari`) gönderimi yok; KVKK metni adres girilince bildirimden bahsediyor.
- Tedavi "son güncelleme" tarih alanı (şu an sabit 30 Kasım 2026, `TedaviHero` `GUNCELLEME`).
- `METIN` sabitindeki alanlar (`menuOne`, `hizmetAlt`, `birim`, `hizmetSon`, `plan`, `hakkimdaIkinci`, `slogan`, `footerEk`, `talep`) panele taşınmalı.
- SEO alanları (`seoBaslik`/`seoAciklama`) panelden dolunca JSON-LD açıklaması da onları kullanmalı.
- Panel `bakim` alanını boolean zorunlu kaydetmeli (`undefined` şu an canlı sayılıyor).
- **Zorunlu:** panelde site yetkisi (`getSessionUser().siteler`); her panel sayfası ve server action `requireUser()` çağırmalı.
- **Zorunlu, Plan 4'ten önce:** Hostinger veritabanı türünü doğrula. MariaDB ise `json()` kolonları string döner; `customType` ile `JSON.parse`.
- DB'den gelen linkler (`video.url`, `randevuUrl`, `sosyal.*`, `oneCikan.hedef`) kayıtta `javascript:` vb. için doğrulanmalı.
- Kayıtta `revalidateTag('site:<anahtar>')` (şu an 60 sn gecikme).
- `footerUyari` zorunlu alan (boş bırakılamaz); footer listesinde boş `etiket` ve aynı adlı kayıt doğrulaması.
- Kategori birim kelimesi kategori adına bağlı (`data/doktor.ts`); kategori anahtarına taşınmalı.
- İndeksler: `form_talep(site, olusturma)`, `oturum(bitis)`.
- `ozgecmis.egitim[].yil` alanı "Tıp eğitimi · 2013" gibi metin tutuyor; panel etiketi/bölünmesi.
- Formda `islem` alanı API'de var, arayüzde yok: ya seçim kutusu eklenecek ya alan kaldırılacak.
- Küçükler: oturum kimliğini sha256 ile saklama; giriş yapmış kullanıcıyı giriş sayfasından panele yönlendirme; geçersiz oturumla çıkışta eski çerezi silme; `slug.ts` regex'inde ham birleştirici karakterler; ilk istekteki sahte hash zamanlaması; `.env.example`'daki kullanılmayan `SESSION_SECRET`.

## Plan 5 (Blog, GitHub, Hostinger yayını)
- **Yayın engeli:** `UPLOAD_DIR` dağıtım klasörünün dışında kalıcı bir yol olmalı (her yayında silinmemeli) ve yedeklemeye dahil edilmeli.
- **Yayın engeli:** `SMTP_FROM` zorunlu (ne `SMTP_FROM` ne `SMTP_USER` varsa bildirim gönderilmez); SMTP bilgileri (`SMTP_HOST/PORT/USER/PASS`) Hostinger e-posta hesabından alınıp ortama girilmeli.
- ~~Server Action gövde sınırı 8 MB~~ — Plan 5 Task 3'te yapıldı: yükleme `POST /api/panel/medya` route'unda (8 MB + 64 KB `Content-Length` sınırı, aşımda 413), `bodySizeLimit` kaldırıldı.
- **Yayın engeli:** `jsonKolon` (MariaDB'nin JSON'u string döndürmesi) gerçek Hostinger MariaDB'sinde doğrulanmalı.
- ~~`next build` `DATABASE_URL` olmadan başarısız~~ — Plan 5 Task 3'te yapıldı: havuz ilk sorguda kurulur, eksikse sorgu "DATABASE_URL tanımlı değil" nedeniyle reddedilir.
- Üretim veritabanı `utf8mb4_turkish_ci` ile oluşturulmalı; `0000` göçü asla düzenlenmemeli, yeni göç eklenmeli.
- Hız sınırı `x-forwarded-for` ilk girdisine bağlı: Hostinger proxy'sinin başlığı ezip ezmediği doğrulanmalı; giriş kilidine IP bazlı sınır Plan 4 son incelemede eklendi (15 dk'da 20 deneme, `lib/sinir.ts`); sayaçlar süreç başına.
- ~~Eski oturum ve `giris_deneme` kayıtları için temizlik işi~~ — Plan 5 Task 3'te yapıldı: `POST /api/temizlik` (Bearer `TEMIZLIK_ANAHTARI`); Hostinger cron'una bağlanması Task 5'te.
- ~~scrypt parametreleri hash'e yazılmalı~~ — Plan 4'te yapıldı (`scrypt$N$r$p$<tuz>$<özet>`, N=131072; eski biçim doğrulanmaya devam eder).
- ~~Tohum betiği üretimde `--force` olmadan çalışmamalı~~ — Plan 5 Task 3'te yapıldı (`NODE_ENV=production` iken `--force` yoksa 1 ile çıkar).
- Dev veritabanındaki test kullanıcısı `admin@ornek.test` üretim verisine taşınmamalı.
- ~~`web/README.md` ve `db:migrate`/`seed` npm komutları; `turbopack.root`/`outputFileTracingRoot`~~ — Plan 5 Task 3'te yapıldı (`db:migrate`, `seed`, `admin`, `start` komutları; README; kök ayarları).
- Sondaki noktalı alan adı, `x-forwarded-host` davranışı.
- HTTP→HTTPS yönlendirmesi Next'te yok (eski `.htaccess`'te vardı; Gizlilik metni vaat ediyor); Hostinger'da doğrulanmalı.
- ~~DB kapalı ve önbellek soğukken doktor `/bakim` sayfası 500 veriyor~~ — Plan 5 Task 3'te yapıldı (sade "Sitemiz kısa bir bakımda" metni).
- Form olmayan sayfalarda (tedavi detay, Hakkımda) intl-tel-input CSS'i boşuna yükleniyor.
- ~~Üretim başlıkları (CSP vb.) `next start` yanıtında elle kontrol edilmeli~~ — Plan 5 Task 3'te yapıldı (CSP, HSTS, X-Frame-Options görüldü); canlı alan adında Task 5'te yeniden bakılır.

### Plan 4'ten devredilen bilinçli ertelemeler
- Blog modülü (spec menüsünde var; panel menüsüne Plan 5'te eklenir).
- Zengin metin editörü yok: SSS cevabı ve `bio` düz metin alanında elle `<strong>`/`<em>`/`<a>` yazılır (kayıtta `sanitize-html` ile temizlenir). SSS cevabında satır sonu (`<br>`/`<p>`) izinli değil.
- ~~Zamanlanmış saklama işi yok~~ — Plan 5 Task 3'te `POST /api/temizlik` ucu eklendi (talep saklama, `oturum`, `giris_deneme`); Hostinger cron'una bağlanması Task 5 Step 6.
- ~~Talep bildirimi istek içinde~~ — son incelemede `after()`'a taşındı, SMTP zaman aşımları 10 sn.
- Bakım modu: kayıt aynı süreçte önbelleği boşaltır; başka süreçlerde (site başına ayrı yükleme) en geç 30 sn gecikir.
- Tedavi JSON-LD `description` hâlâ `kisaAciklama`'dan; `seoAciklama` doluysa onu kullanmalı.
- İletişim formundaki `islem` alanı API'de var, arayüzde yok (seçim kutusu ya da alanı kaldır).
- ~~Site ayarlarında `ad`/`telefon`/`eposta` boş kaydedilebiliyor~~ — son incelemede zorunlu ve e-posta biçimi denetimli.
- Medya silmede kullanım denetimi yalnız göreli adresleri arar (mutlak adres kopyaları kaçar); 8 MB Server Action gövde sınırı girişi de kapsıyor.
- Uzunluk sınırları eksik alanlar (tedavi kısa açıklama/detay, SSS ham girdi); `siraKaydet` kimlik listesine üst sınır (ör. 500).
- Talep listesinde sayfalama yok (saklama süresi sınırlıyor); CSV tarihleri ISO değil.
- Instagram adresi kontrolü `instagram.com` altındaki her yolu kabul ediyor (`/p|reel|reels|tv/` istenmeli).
- Kullanıcılar: geçici parola e-postayla gönderilmiyor (yönetici kullanıcıya kendisi iletir); kullanıcı kendi parolasını değiştiremez, ilk girişte parola değiştirme zorunluluğu yok. Yönetici kendi parolasını sıfırlarsa kendi oturumu da kapanır.
