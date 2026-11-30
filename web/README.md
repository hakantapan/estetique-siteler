# Estetique siteleri (Next.js)

Op. Dr. Jehat Kızılkan ve Uzm. Dr. Betül Kızılkan sitelerini tek koddan sunan Next.js 16 uygulaması; yönetim paneli (`/panel`) ve blog dahil.
Hangi sitenin sunulacağı `Host` başlığından (ya da `SITE` ortam değişkeninden) çözülür. Veritabanı MySQL/MariaDB.

## Yerel kurulum

Gereksinimler: Node.js 22.12+, Docker (yerel MySQL için).

```bash
# MySQL 8, port 3307, Türkçe karşılaştırma (utf8mb4_turkish_ci)
docker run -d --name estetique-mysql -p 127.0.0.1:3307:3306 -e MYSQL_ALLOW_EMPTY_PASSWORD=yes \
  mysql:8.0 --character-set-server=utf8mb4 --collation-server=utf8mb4_turkish_ci
docker exec estetique-mysql mysql -uroot -e "CREATE DATABASE estetique; CREATE DATABASE estetique_test"

cd web
cp .env.example .env        # değerleri düzenleyin
npm ci
npm run db:migrate          # tabloları kurar
npm run seed                # eski statik sitelerden içeriği veritabanına yazar
npm run admin -- ben@ornek.com   # yönetici kullanıcı (parolayı sorar)
npm run dev
```

Geliştirmede siteler `http://jehat.localhost:3000` ve `http://betul.localhost:3000` adreslerinde açılır; panel `/panel`.

## Testler

```bash
npm test                    # vitest; DATABASE_URL_TEST veritabanına bağlanır
npx tsc --noEmit
npx eslint src test scripts
```

Testler tabloları boşaltır; bu yüzden `DATABASE_URL_TEST` veritabanı adı `_test` ile bitmeli (yoksa test başlamaz). Migration'lar test başlarken otomatik uygulanır.

## Komutlar

| Komut | Ne yapar |
| --- | --- |
| `npm run dev` | Geliştirme sunucusu |
| `npm run build` / `npm start` | Üretim derlemesi / sunucu (`PORT`, varsayılan 3000). Derleme için `DATABASE_URL` gerekmez |
| `npm run db:migrate` | `drizzle/` klasöründeki bekleyen migration'ları uygular (tekrar çalıştırmak güvenli) |
| `npm run seed` | Eski statik sitelerden içeriği yazar; **bir sitenin bütün içeriğini silip yeniden yazar** (panel düzenlemeleri gider). `NODE_ENV=production` iken yalnız `npm run seed -- --force` ile çalışır |
| `npm run admin -- <eposta>` | Yönetici oluşturur ya da parolasını günceller |

Şema değişikliği: `src/db/schema.ts`'i düzenleyip `npx drizzle-kit generate`; var olan migration dosyaları (özellikle `0000`) düzenlenmez, yeni dosya eklenir.

## Ortam değişkenleri

`.env.example` dosyasındaki her anahtar açıklamalıdır.

| Değişken | Açıklama |
| --- | --- |
| `DATABASE_URL` | `mysql://kullanici:parola@sunucu:3306/veritabani`; çalışma anında şart |
| `DATABASE_URL_TEST` | Yalnız testler (`_test` ile biten veritabanı) |
| `SITE` | Boş bırakılırsa site `Host`'tan çözülür; dolu ise o uygulama yalnız o siteyi sunar (`jehat`, `betul`) |
| `UPLOAD_DIR` | Panel görsel yüklemelerinin klasörü. Üretimde uygulama klasörünün **dışında** kalıcı, **mutlak** bir yol olmalı |
| `MEDIA_BASE_URL` | Görsel adresi öneki (varsayılan `/uploads`) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Talep bildirimi e-postası; `SMTP_HOST` ve gönderen (`SMTP_FROM` ya da `SMTP_USER`) boşsa bildirim gönderilmez |
| `TEMIZLIK_ANAHTARI` | `/api/temizlik` ucunun Bearer anahtarı (32+ rastgele karakter); boşsa uç her isteği reddeder |

## Hostinger'a yayın

1. **Veritabanı:** hPanel'de MySQL veritabanı ve kullanıcı oluşturun; karşılaştırmayı `utf8mb4_turkish_ci` yapın (`ALTER DATABASE <ad> COLLATE utf8mb4_turkish_ci`). Sunucu MariaDB ise JSON kolonları metin döner; kod bunu karşılar (`jsonKolon`), ilk kurulumda bir kez doğrulayın.
2. **Node.js uygulaması:** GitHub deposundan bağlayın; kök klasör `web`, Node 22, derleme `npm ci --include=dev && npm run build` (üretim ortamı devDependencies'i atlayabilir; `tsx`, `cheerio`, `typescript` gerekir), başlatma `npm start`.
3. **Ortam değişkenleri:** yukarıdaki tablodaki anahtarları Node.js uygulamasının ortamına girin. `UPLOAD_DIR` **mutlak yol** (ör. `/home/uXXXXXXX/domains/uploads`; `~` hPanel'de açılmaz) ve uygulama klasörünün dışında olmalı, ayrıca yedeklenmeli; aksi hâlde her yayında yüklenen görseller silinir. Üretimde göreli yol verilirse uygulama "UPLOAD_DIR mutlak yol olmalı" hatası verir.
4. **İlk kurulum** (SSH, `web/` içinde; ortam değişkenleri kabukta tanımlı olmalı ya da `web/.env` oluşturulmalı):
   ```bash
   npm run db:migrate
   npm run seed -- --force      # yalnız ilk kurulumda
   npm run admin -- ben@ornek.com
   ```
5. **Alan adları:** `opdrjehatkizilkan.com` ve `dermatologbetulkizilkan.com` aynı uygulamaya bağlanır (`SITE` boş). Tek uygulamaya bağlanamıyorsa aynı depo iki uygulama olarak kurulur: biri `SITE=jehat`, diğeri `SITE=betul`.
6. **Temizlik işi:** hPanel Cron'da günde bir (`<anahtar>` yerine `TEMIZLIK_ANAHTARI` değerini yazın; cron kabuğunda ortam değişkenleri olmayabilir):
   ```bash
   curl -fsS -X POST -H "Authorization: Bearer <anahtar>" https://opdrjehatkizilkan.com/api/temizlik
   ```
   Saklama süresi geçen form talepleri, süresi geçmiş oturumlar ve 1 günden eski giriş denemeleri silinir. Veritabanı iki sitede ortak olduğundan tek çağrı yeter. Uç, bakım modunda da çalışır.
7. **Doğrulama:** `curl -sI https://opdrjehatkizilkan.com/` yanıtında `Content-Security-Policy`, `Strict-Transport-Security` ve `X-Frame-Options` bulunmalı; `http://` adresi `https://`'e yönlenmeli; panelde görsel yükleyip uygulamayı yeniden yayınlayın, görsel durmalı.
