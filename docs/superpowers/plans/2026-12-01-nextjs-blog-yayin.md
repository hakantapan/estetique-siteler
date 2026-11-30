# Blog ve Yayın (Plan 5) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Jehat ve Betül sitelerine panelden yönetilen blog eklemek, uygulamayı üretime hazırlamak, kodu GitHub'a koymak ve Hostinger'da yayına almak.

**Architecture:** Blog, mevcut `blog_yazi`/`blog_kategori` tablolarını kullanır; okuma `unstable_cache` + `site:<anahtar>` etiketiyle (Plan 1 deseni), panel modülü tedaviler modülünün desenini (`requireSite` → doğrula → `dbYaz` → `yenile`) izler. Gövde Tiptap ile yazılır, sunucuda izin listesiyle temizlenip HTML olarak saklanır. Üretim hazırlığı: tembel DB bağlantısı, medya yüklemesinin route handler'a taşınması, zamanlanmış temizlik ucu, npm komutları ve README. Yayın adımları kullanıcı onayı ve hesap erişimi gerektirir; kod görevlerinden ayrıdır.

**Tech Stack:** Next.js 16.4.6 (App Router), drizzle-orm + mysql2, sanitize-html, Tiptap (`@tiptap/react`, `@tiptap/pm`, `@tiptap/starter-kit`, `@tiptap/extension-link`, `@tiptap/extension-image`), vitest.

**Spec:** `docs/superpowers/specs/2026-11-30-nextjs-panel-design.md` (Blog: satır 56, 74-75, 84, 92-95, açık soru 2; Yayın: satır 14, 32-33, 112, 122). Ertelenenler: `docs/superpowers/plans/2026-11-30-nextjs-temel-ertelenenler.md` "Plan 5" bölümü.

## Global Constraints

- Yalnız Jehat ve Betül (`PanelSite = "jehat" | "betul"`). Scarlet ertelendi; blog Scarlet'te yok, Scarlet `/blog` 404.
- Her sitenin kendi blogu vardır; her sorgu ve yazma `site` ile kapsanır.
- Her panel sayfası ve server action ilk satırda `requireSite(siteAdi)` çağırır; site her zaman bağlı parametreden gelir, FormData'dan asla.
- Blog gövdesi sunucuda `temizBlogHtml` ile temizlenmeden kaydedilmez. İzinli etiketler: `p, h2, h3, strong, em, u, s, ul, ol, li, blockquote, a, img, br`. `a` yalnız `href` (http/https ya da tek `/` ile başlayan göreli, `temizle.ts`'teki `hrefGecerli`), `img` yalnız `src` (aynı kural) ve `alt`.
- Kapak ve URL alanları `guvenliUrl` ile doğrulanır.
- Yayında sayılma: `durum = "yayinda"` VE `yayinTarihi <= now()`. "Yayında" olarak kaydedilen yazının `yayinTarihi` boşsa kayıt anı yazılır.
- Slug site içinde tekildir; boşsa `slugify(baslik)`. Yalnız `[a-z0-9-]`.
- Panel arayüzü ve tüm hata metinleri Türkçe. Footer uyarısı her public sayfada (Kabuk zaten koyar).
- Hasta yorumu/puan/rozet eklenmez. Kartlara kendiliğinden çizim eklenmez.
- DB hatası günlüğe yalnız sabit metin + `cause.code` (`dbYaz`/`dbHatasi`); kişisel veri günlüğe yazılmaz.
- `0000`–`0003` göçleri düzenlenmez; şema değişikliği gerekirse yeni göç.
- Testler yalnız `_test` veritabanında. Commit yalnız `web/` ve `docs/` yolları; kökteki HTML ve `scripts/` dosyalarına dokunulmaz.
- Commit sonu: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- GitHub deposu oluşturma, push ve Hostinger/DNS adımları kullanıcının açık onayı olmadan yapılmaz.

## Review Focus

1. Gelecek tarihli "yayında" yazı: tarih gelene kadar public listede, detayda ve sitemap'te görünmez (Task 1 testi).
2. Taslak yazının slug'ı tahmin edilerek açılması: 404 (Task 1 testi); önizleme yalnız oturumla (Task 2 testi).
3. Gövdeye yapıştırılan zararlı HTML (`<img onerror>`, `<a href="javascript:">`, `<iframe>`, `style`): kayıtta atılır (Task 2 testi).
4. Blogda kullanılan bir görselin Medya'dan silinmesi: engellenir (Task 2 testi, `medyaSil`).
5. `DATABASE_URL` olmadan `next build`: başarılı (Task 3 doğrulaması).

---

### Task 1: Public blog sayfaları

**Files:**
- Create: `web/src/data/blog.ts`, `web/src/app/blog/page.tsx`, `web/src/app/blog/[slug]/page.tsx`, `web/src/components/blog/BlogListe.tsx`, `web/src/components/blog/BlogYazi.tsx`, `web/src/styles/blog.css`
- Modify: `web/src/data/doktor.ts` (`oku` dönüşüne `blogVar: boolean`), `web/src/components/doktor/Nav.tsx` (masaüstü ve mobil menüye "Blog", `aktif?: "hakkimda" | "blog"`), `web/src/app/sitemap.ts`
- Test: `web/test/blog.test.tsx`

**Interfaces:**
- Produces:
  - `getBlogListe(site: DoktorSite): Promise<BlogKart[]>` — yalnız yayındakiler, `yayinTarihi` azalan.
  - `getBlogYazi(site: DoktorSite, slug: string): Promise<BlogDetay | null>` — yayında değilse ya da slug büyük/küçük harf farklıysa `null` (tedavi rotasındaki gibi birebir slug karşılaştırması).
  - `getBlogTaslak(site: DoktorSite, id: number): Promise<BlogDetay | null>` — durumdan bağımsız (önizleme için, Task 2 kullanır).
  - `type BlogKart = { slug: string; baslik: string; ozet: string | null; kapak: string | null; kategori: string | null; yayinTarihi: Date }`
  - `type BlogDetay = BlogKart & { id: number; govde: string; yazar: string | null; seoBaslik: string | null; seoAciklama: string | null }`
  - `BlogYazi({ s, y }: { s: DoktorSayfa; y: BlogDetay })` bileşeni (Task 2 önizlemesi kullanır).
  - Önbellek: `unstable_cache`, etiket `site:<anahtar>`, `revalidate: 60`.

- [ ] **Step 1: Write the failing tests** in `web/test/blog.test.tsx` (jehat ve betul tohumlu; yazılar testte eklenir, `afterEach` siler):
  - `getBlogListe`: yayında + geçmiş tarihli görünür; taslak görünmez; `yayinTarihi` yarın olan "yayında" görünmez; başka sitenin yazısı görünmez; sıra tarih azalan.
  - `getBlogYazi("jehat", "ornek")` yayındaysa döner; `"ORNEK"` → `null`; taslak → `null`; gelecek tarihli → `null`.
  - `/blog` sayfası yayında yazı yokken `notFound()` (digest `NEXT_HTTP_ERROR_FALLBACK;404`); varken kart başlığı ve `/blog/ornek` linki çizilir.
  - `/blog/[slug]` çıktısında `<h1>` başlık, gövde HTML'i, footer uyarısı (`fnote`) ve `BlogPosting` JSON-LD (`headline`, `datePublished` ISO, `author.name` = `tamAd(s)`); JSON-LD içinde ham `<` yok.
  - Nav: `blogVar` true iken masaüstü ve mobil menüde `href="/blog"`; false iken yok.
  - `sitemapGirdileri("jehat")` yayındaki yazıyı `https://opdrjehatkizilkan.com/blog/ornek` olarak, `/blog`'u yalnız en az bir yazı varken içerir; taslak ve gelecek tarihli yok.

- [ ] **Step 2: Run** `cd web && npx vitest run test/blog.test.tsx` — Expected: FAIL (modül yok).

- [ ] **Step 3: Implement.**
  - `data/blog.ts`: sorgular `site` + `durum` + `lte(yayinTarihi, sql\`now()\`)`; kategori adı `leftJoin(blogKategori)`.
  - `oku` (doktor.ts) `blogVar` için tek `count` sorgusu, aynı yayında koşuluyla.
  - Sayfalar `doktorSitesi()` kullanır (Scarlet → 404); düzen `Kabuk` + `Nav aktif="blog"`; `blog.css` yalnız bu sayfalarda yüklenir ve `doktor.css` renk değişkenlerini (`--brand` vb.) kullanır. Liste: başlık bandı ("Blog" + `s.ayar.ad`), kart ızgarası (kapak, kategori, tarih `tr-TR` uzun biçim, başlık, özet). Detay: başlık, tarih, yazar (boşsa `tamAd(s)`), kapak, gövde (`dangerouslySetInnerHTML`, gövde kayıtta temizlendi), altta "Tüm yazılar" linki.
  - Metadata: `seoBaslik ?? \`${baslik} | ${tamAd(s)}\``, `seoAciklama ?? ozet`, canonical `https://<alan>/blog/<slug>`, `openGraph.type = "article"`.

- [ ] **Step 4: Run** `npx vitest run test/blog.test.tsx` — Expected: PASS. Sonra `npm test`, `npx tsc --noEmit`, `npx eslint src test scripts` — hepsi temiz.

- [ ] **Step 5: Görsel kontrol.** Dev sunucuda (test DB değil, dev DB'ye geçici bir yayında yazı ekleyip) `jehat.localhost:<port>/blog` ve detay masaüstü ve 375 px; konsolda hata yok; menü linki görünür. Geçici yazıyı sil.

- [ ] **Step 6: Commit**

```bash
git add web/src web/test
git commit -m "feat: public blog sayfaları"
```

### Task 2: Panel blog modülü

**Files:**
- Create: `web/src/app/panel/(korumali)/[site]/blog/page.tsx`, `.../blog/actions.ts`, `.../blog/[id]/page.tsx`, `.../blog/[id]/BlogFormu.tsx`, `.../blog/kategori/KategoriListe.tsx`, `web/src/components/panel/Editor.tsx`, `web/src/app/panel/(korumali)/[site]/onizleme/blog/[id]/page.tsx`
- Modify: `web/src/lib/panel/temizle.ts` (`temizBlogHtml`), `web/src/components/panel/Menu.tsx` (Tedaviler'den sonra "Blog", `/blog`), `web/src/lib/medya.ts` (`medyaSil` kullanım denetimi), `web/src/app/panel/panel.css` (editör araç çubuğu), `web/package.json`
- Test: `web/test/panel-blog.test.ts`

**Interfaces:**
- Consumes: `requireSite`, `dbYaz`, `yenile`, `guvenliUrl`, `slugify`, `MedyaSec`, `SilDugmesi`, `kayitHatasi`, `getBlogTaslak`, `BlogYazi` (Task 1).
- Produces:
  - `temizBlogHtml(html: string): string` (temizle.ts).
  - `blogKaydet(siteAdi: string, id: number | null, form: FormData): Promise<KayitSonuc>` — `KayitSonuc` tedaviler/actions.ts'teki tiple aynı.
  - `blogSil(siteAdi: string, id: number): Promise<IslemSonuc>`
  - `blogKategoriKaydet(siteAdi: string, ad: string): Promise<IslemSonuc>`, `blogKategoriSil(siteAdi: string, id: number): Promise<IslemSonuc>` — silinen kategorideki yazılar FK ile `null` olur.
  - `Editor({ name, deger, site }: { name: string; deger: string; site: PanelSite })` — Tiptap; içeriği gizli `<input name={name}>`'e HTML olarak yazar; araç çubuğu: Kalın, İtalik, Altı çizili, Üstü çizili, Başlık 2, Başlık 3, Madde listesi, Numaralı liste, Alıntı, Bağlantı (adres sorar; boş → kaldırır), Görsel (`MedyaSec` ile seçilen görseli imleç yerine ekler).
  - Form alanları: `baslik`, `slug`, `ozet`, `govde`, `kapak`, `kategoriId` (boş = yok), `yazar`, `durum` (`taslak`/`yayinda`), `yayinTarihi` (`datetime-local`, Europe/Istanbul olarak yorumlanır), `seoBaslik`, `seoAciklama`.

- [ ] **Step 1: Write the failing tests** in `web/test/panel-blog.test.ts`:
  - `temizBlogHtml`: `<img src=x onerror=alert(1)>` → `src` düşer (göreli değil, `x`), `onerror` yok; `<a href="javascript:alert(1)">a</a>` → `<a>a</a>`; `<iframe>`, `<script>`, `style=` atılır; `<h2>`, `<ul><li>`, `<blockquote>`, `<img src="/uploads/jehat/2026/12/a.webp" alt="x">` aynen kalır.
  - `blogKaydet` oturumsuz → girişe yönlenir; yalnız betul editörü jehat'a → 404; Scarlet → 404; hiçbirinde DB değişmez ve `revalidateTag` çağrılmaz.
  - Zorunlu alanlar: boş başlık → `hatalar.baslik = "Başlık gerekli."`; boş gövde → `hatalar.govde = "Yazı gövdesi boş olamaz."`; `kapak = "javascript:x"` → `hatalar.kapak = "Geçerli bir adres girin."`; geçersiz slug `"Ab c"` → `hatalar.slug = "Yalnız küçük harf, rakam ve tire."`.
  - Boş slug → `slugify(baslik)`; aynı sitede aynı slug → `hatalar.slug = "Bu adres başka bir yazıda kullanılıyor."`; başka sitede aynı slug → kabul.
  - `durum=yayinda` ve tarih boş → `yayinTarihi` kayıt anına ±5 sn; `durum=taslak` → tarih boş bırakılırsa `null`.
  - Başarılı kayıt `revalidateTag("site:jehat", …)` çağırır; gövde temizlenmiş saklanır.
  - `blogSil` başka sitenin id'si → `{ ok: false }`, satır durur.
  - `medyaSil`: blog kapağı ya da gövdede `src` olarak geçen görsel → `{ ok: false, hata: "Bu görsel kullanılıyor; önce kaldırın." }` (mevcut mesaj neyse o).
  - Önizleme sayfası oturumsuz → giriş; başka site editörü → 404; taslak yazıyı çizer, `robots` noindex.
  - Menü: `menuOgeleri("jehat","editor")` sırası Pano, Tedaviler, Blog, SSS ve Konular, …

- [ ] **Step 2: Run** `npx vitest run test/panel-blog.test.ts` — Expected: FAIL.

- [ ] **Step 3: Install** `cd web && npm install @tiptap/react @tiptap/pm @tiptap/starter-kit @tiptap/extension-link @tiptap/extension-image` (`@tiptap/extension-underline` StarterKit'te yoksa onu da). Implement as listed; liste sayfası: tablo (başlık, durum rozeti "Taslak"/"Yayında"/"Zamanlandı", tarih, kategori, "Düzenle", yayındaysa "Sitede gör", "Önizle"), üstte "Yeni yazı" ve kategori listesi (ekle/sil). Uzunluk sınırları: başlık 200, slug 200, özet 600, yazar 160, seoBaslik 200, seoAciklama 400, gövde 1 000 000 karakter (temizlenmiş). Form `onSubmit` + `startTransition` + `.catch(kayitHatasi)` (TedaviFormu deseni).

- [ ] **Step 4: Run** `npx vitest run test/panel-blog.test.ts` — PASS; `npm test`, `tsc`, `eslint`, `npm run build` temiz.

- [ ] **Step 5: Elle kontrol.** Panelde yazı oluştur (başlık, kalın metin, liste, görsel, bağlantı), önizle, yayınla; public `/blog` ve detayda gör; Medya'dan o görseli silmeyi dene (engellenmeli); yazıyı sil. Konsol temiz.

- [ ] **Step 6: Commit**

```bash
git add web/src web/test web/package.json web/package-lock.json
git commit -m "feat: panel blog modülü"
```

### Task 3: Üretim hazırlığı

**Files:**
- Modify: `web/src/db/index.ts` (tembel havuz), `web/next.config.ts` (bodySizeLimit kaldırılır; `outputFileTracingRoot` ve `turbopack.root` = `web/`), `web/src/components/panel/MedyaSec.tsx` ve `web/src/app/panel/(korumali)/[site]/medya/*` (yükleme `fetch` ile route handler'a), `web/src/app/bakim/page.tsx` (DB hatasında sade metin), `web/scripts/seed.ts` (`NODE_ENV=production` iken `--force` yoksa çık), `web/package.json` (scripts), `web/.env.example`, `web/README.md`
- Create: `web/src/app/api/panel/medya/route.ts`, `web/src/app/api/temizlik/route.ts`, `web/scripts/migrate.ts`
- Test: `web/test/uretim.test.ts`

**Interfaces:**
- Produces:
  - `POST /api/panel/medya?site=<site>` multipart `dosya` → `200 { ok: true, medya: { id, url } }` | `400 { ok: false, hata }`; oturum yoksa `401`, yetkisiz site `404`; `Content-Length` > `MEDYA_MAKS_BAYT + 64 KB` ise gövde okunmadan `413 { ok:false, hata: "Dosya çok büyük (en fazla 8 MB)." }`. İçeride `requireSite` yerine aynı mantık JSON yanıtla (redirect değil).
  - `POST /api/temizlik` başlık `Authorization: Bearer <TEMIZLIK_ANAHTARI>`; anahtar ortamda yoksa ya da eşleşmezse `401` (karşılaştırma `timingSafeEqual`). Yapar: her panel sitesi için `eskiTalepleriSil(site)`, süresi geçmiş `oturum` sil, 1 günden eski `giris_deneme` sil. Yanıt `{ ok: true, talep: number, oturum: number, deneme: number }`.
  - npm scripts: `"db:migrate": "tsx scripts/migrate.ts"`, `"seed": "tsx scripts/seed.ts"`, `"admin": "tsx scripts/create-admin.ts"`, `"start": "next start -p ${PORT:-3000}"`.
  - `.env.example` anahtarları: `DATABASE_URL`, `UPLOAD_DIR`, `MEDIA_BASE_URL`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, `TEMIZLIK_ANAHTARI`, `SITE` (yalnız site başına ayrı yükleme yapılırsa); kullanılmayan `SESSION_SECRET` kaldırılır.

- [ ] **Step 1: Write the failing tests** in `web/test/uretim.test.ts`:
  - `@/db` modülü `DATABASE_URL` silinmişken import edilince hata vermez (`vi.resetModules` + dinamik import); ilk sorguda `"DATABASE_URL tanımlı değil"` hatası verir.
  - Medya route: oturumsuz 401; betul editörü `?site=jehat` → 404; 9 MB `Content-Length` → 413 ve diske/DB'ye iz yok; geçerli PNG → 200 ve `medya` satırı.
  - Temizlik: anahtarsız 401; yanlış anahtar 401; doğru anahtar → 13 ay önceki talep silinir, 1 ay önceki kalır; süresi geçmiş oturum silinir, geçerli oturum kalır.
  - `seed` `NODE_ENV=production` ve `--force` yokken kodu 1 ile çıkar, DB değişmez (alt süreçle).
  - Bakım sayfası `getDoktorSayfa` hata fırlatırken (mock) 503 içeriğini sade metinle çizer (çökmez).

- [ ] **Step 2: Run** `npx vitest run test/uretim.test.ts` — FAIL.

- [ ] **Step 3: Implement.** Tembel DB: `db` dışa aktarımı korunur (çağıranlar değişmez); havuz ilk kullanımda kurulur (ör. drizzle'a `Proxy` ya da `getDb()` + `db` getter — imza: `export const db: MySql2Database<typeof schema>`). `migrate.ts`: `drizzle-orm/mysql2/migrator` ile `drizzle/` klasörünü uygular. README: yerel kurulum, test DB, komutlar, ortam değişkenleri ve "Hostinger'a yayın" bölümü (Task 5 adımlarının kısa hâli).

- [ ] **Step 4: Verify.** `npm test` PASS; `env -u DATABASE_URL npm run build` başarılı; `npm run build && PORT=3010 npm start` ile `curl -sI -H 'Host: opdrjehatkizilkan.com' localhost:3010/` yanıtında CSP, HSTS, X-Frame-Options var (dev DB ile). Panelde görsel yükleme hâlâ çalışır (elle). Sunucuyu durdur.

- [ ] **Step 5: Ertelenenler belgesini güncelle** (`Plan 5` maddelerinden bu görevde kapananları işaretle) ve commit:

```bash
git add web docs/superpowers/plans/2026-11-30-nextjs-temel-ertelenenler.md
git commit -m "chore: üretim hazırlığı (tembel DB, medya route, temizlik ucu, komutlar)"
```

### Task 4: GitHub deposu (kullanıcı onayı gerekir)

- [ ] **Step 1:** Kökte `git status` ve `.gitignore` kontrolü: `.env*` (örnek hariç), `web/uploads`, `node_modules`, `.next`, `.superpowers/` izlenmiyor; `git ls-files | grep -i -E '\.env$|parola|secret'` boş.
- [ ] **Step 2:** Kullanıcıdan onay al: depo adı (öneri `estetique-siteler`), **gizli** (private), sahibi `hakantapan`. Diğer oturumun commit'lenmemiş HTML değişiklikleri depoya girmez (çalışma ağacında kalır).
- [ ] **Step 3:** Onaydan sonra: `gh repo create <ad> --private --source . --remote origin --push` (yalnız `main`). Doğrula: `gh repo view <ad> --json visibility,defaultBranchRef` → `PRIVATE`, `main`.

### Task 5: Hostinger yayını (kullanıcıyla birlikte)

Bu görev kodu değiştirmez; adımların çoğu kullanıcının hesabında yapılır. `hostinger:deploy-to-hosting` skill'i yüklenip izlenir; Hostinger bağlantısı yetkisizse adımlar hPanel'de kullanıcıya tek tek verilir.

- [ ] **Step 1: Veritabanı.** hPanel'de MySQL veritabanı ve kullanıcı oluştur; `SELECT VERSION()` ile tür (MySQL/MariaDB) ve sürümü öğren; varsayılan karşılaştırma `utf8mb4_turkish_ci` yapılır (`ALTER DATABASE … COLLATE utf8mb4_turkish_ci`). MariaDB ise `npm test`'teki `jsonKolon` testi o sunucuya karşı bir kez çalıştırılır (geçici `_test` veritabanıyla).
- [ ] **Step 2: Node.js uygulaması.** GitHub deposundan, kök klasör `web`, Node 22, derleme `npm ci --include=dev && npm run build` (üretim ortamı devDependencies'i atlayabilir; `tsx`, `cheerio`, `typescript` gerekir), başlatma `npm start`. Otomatik yayın `main`.
- [ ] **Step 3: Ortam değişkenleri.** `.env.example`'daki her anahtar; `UPLOAD_DIR` **mutlak yol** ve uygulama klasörünün **dışında** kalıcı olmalı (ör. `/home/uXXXXXXX/domains/uploads`; `~` hPanel'de açılmaz, göreli yol uygulama klasörüne çözülür ve yayında silinir); `TEMIZLIK_ANAHTARI` 32+ rastgele karakter; SMTP bilgileri Hostinger e-posta hesabından (`SMTP_FROM` dolu).
- [ ] **Step 4: İlk kurulum.** Sunucu terminalinde `npm run db:migrate`, `npm run seed -- --force` (yalnız ilk kez), `npm run admin` (kullanıcının e-postası; parolayı kullanıcı girer). Görseller: `web/public/img` depoda zaten var.
- [ ] **Step 5: Alan adları.** Önce geçici/önizleme adresinde doğrula. Sonra `opdrjehatkizilkan.com` ve `dermatologbetulkizilkan.com` uygulamaya bağlanır (tek uygulamaya bağlanamıyorsa aynı depo iki uygulama olarak, `SITE=jehat` / `SITE=betul`). DNS değişikliği kullanıcının onayıyla ve uygun saatte.
- [ ] **Step 6: Zamanlanmış iş.** hPanel Cron: günde bir `curl -fsS -X POST -H "Authorization: Bearer $TEMIZLIK_ANAHTARI" https://opdrjehatkizilkan.com/api/temizlik`.
- [ ] **Step 7: Canlı doğrulama** (her iki alan adında):
  - `http://` → `https://` yönleniyor; CSP ve HSTS başlıkları var.
  - Eski `/burun-estetigi.html` → 308 `/tedaviler/burun-estetigi`.
  - Ana sayfa, bir tedavi detayı, `/hakkimda`, `/kvkk`, `/blog` açılıyor; konsol temiz.
  - Formdan test talebi → panelde görünüyor, bildirim e-postası geliyor; sonra test talebi silinir.
  - Panelde görsel yükle → uygulamayı yeniden yayınla → görsel hâlâ duruyor (`UPLOAD_DIR` kalıcı).
  - `x-forwarded-for`: panel girişinde 21. denemede kilit yalnız o IP'yi etkiliyor (başka ağdan giriş açık).
- [ ] **Step 8: Kapanış.** Ertelenenler belgesinde Plan 5'i kapat; hafızadaki "Yayın yapısı" notunu Next.js + Hostinger akışıyla güncelle (`scripts/build_sites.py` ZIP akışı artık kullanılmaz; dosyalar silinmez, kullanıcı isterse kaldırılır).
