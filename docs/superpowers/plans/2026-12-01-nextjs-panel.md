# Yönetim Paneli — Uygulama Planı (Plan 4/5)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Jehat ve Betül sitelerinin içeriği `/panel`'den yönetilir: site ayarları, medya, tedaviler (detay sayfası dahil), SSS/konular/Instagram, Hakkımda, form talepleri (bildirim, CSV, saklama süresi) ve kullanıcılar; her kayıt siteyi hemen tazeler.

**Architecture:** Plan 1–2'nin `web/` uygulaması. Panel adresleri site anahtarını taşır: `/panel/<site>/<modül>` (`site` ∈ `jehat|betul`); yetki her sayfada ve her Server Action'da `requireSite(site)` ile denetlenir. Sayfalar Server Component, kayıtlar Server Action; istemci JS yalnızca sürükle-sırala, onay kutusu ve medya seçici için küçük `'use client'` bileşenler. Kayıttan sonra `revalidateTag("site:<site>")`. Panelin kendi sade CSS'i var.

**Tech Stack:** Next.js 16.4 (App Router, Server Actions, `src/proxy.ts`), React 19, TypeScript strict, Drizzle 0.45 + mysql2, MySQL 8 / MariaDB uyumlu, Vitest 5. Yeni bağımlılıklar: `sharp` (görsel), `sanitize-html` (+ `@types/sanitize-html`), `nodemailer` (+ `@types/nodemailer`).

**Spec:** `docs/superpowers/specs/2026-11-30-nextjs-panel-design.md` ("Panel", "Giriş", "Görseller", "Zengin metin", "Önbellek", "Varsayılan kararlar") · Devredilenler: `docs/superpowers/plans/2026-11-30-nextjs-temel-ertelenenler.md` ("Plan 4" bölümü bu planda kapanır; Scarlet maddeleri ertelenmiş kalır)

**Kapsam dışı:** Scarlet (kullanıcı 2026-12-01'de erteledi; panel site seçicisinde yok). Blog modülü Plan 5'te. Panelden sayfa düzeni değiştirme yok (spec).

## Global Constraints

- Plan 1–2 kısıtları geçerli: Node `>=22.12`, Türkçe arayüz, Tailwind/bileşen kütüphanesi yok, testler yalnız `_test` ile biten veritabanında (`fileParallelism: false`), `0000`/`0001` göçleri düzenlenmez — şema değişikliği yalnız yeni `0002_*` göçüyle.
- Panel siteleri: `PANEL_SITELERI = ["jehat", "betul"] as const`. Scarlet hiçbir panel listesinde görünmez.
- **Yetki kuralı:** her `/panel/<site>/…` sayfası ve her panel Server Action'ı ilk satırda `requireSite(site)` çağırır (oturum yoksa `/panel/giris`'e yönlendirir; site panel sitesi değilse ya da editör o siteye atanmamışsa 404). Kullanıcılar modülü `requireYonetici()`. Server Action'lar site bilgisini istemciden gelen gizli alandan değil, kendi parametresinden alır ve yine doğrular.
- **Kayıt sonrası:** içerik değiştiren her action `revalidateTag(\`site:${site}\`)` çağırır (`yenile(site)` yardımcısı).
- **HTML temizleme:** yalnız iki alan HTML tutar, ikisi de kayıtta `sanitize-html` ile temizlenir: SSS cevabı (`strong`, `em`, `a[href]` — `href` yalnız `http:`, `https:` ya da `/` ile başlayan göreli; `target`/`rel` atılır) ve Hakkımda `bio` (yalnız `strong`). Diğer bütün metin alanları düz metindir.
- **Link doğrulama:** ayarlardaki ve kayıtlardaki URL alanları (`randevuUrl`, `sosyal.*`, `video.url`, `oneCikan.hedef`, footer hedefleri) yalnız `https:`, `http:`, `tel:`, `mailto:`, `/` ya da `#` ile başlayabilir; diğerleri (`javascript:` vb.) Türkçe hata ile reddedilir.
- **Zorunlu alanlar:** `footerUyari` boş kaydedilemez; `bakim` her zaman boolean kaydedilir.
- **Silme:** her silme düğmesi önce tarayıcı onayı ister ("… silinsin mi? Bu işlem geri alınamaz."); sunucu tarafı yine yetki denetler.
- **Görseller:** yalnız `image/jpeg`, `image/png`, `image/webp`, en fazla 8 MB; `sharp` ile WebP'ye çevrilir, uzun kenar en fazla 2000 px; `UPLOAD_DIR` (derleme klasörü dışı) altına `<site>/<yyyy>/<mm>/<rastgele>.webp` yazılır; adres `MEDIA_BASE_URL` + göreli yol (varsayılan `/uploads`).
- Görünüm: sitenin kendisi değişmez (bu planda doktor sayfalarının çıktısı aynı kalır; yalnız veri kaynağı değişen yerler hariç).
- Başka bir oturum `jehat-kizilkan/*.html`, `betul-kizilkan/*.html`, `scripts/hizmet_sayfalari.py` dosyalarını düzenliyor olabilir: bunlara yazma, commit'e alma. Yalnızca `web/` ve `docs/` stage edilir.
- Testler: Server Action'lar doğrudan çağrılarak test edilir; `next/headers` (`cookies`, `headers`) ve `next/cache` mock'lanır; oturum için test DB'de kullanıcı + oturum kaydı açılır (Plan 1 `auth.test.ts` deseni).

## Review Focus

1. **Başka sitenin editörü:** yalnız `betul`'e atanmış editör `/panel/jehat/tedaviler`'i açarsa 404; aynı editör `jehat` tedavisini silen action'ı doğrudan çağırırsa kayıt silinmez. (Task 1 ve Task 4 testleri)
2. **Zararlı içerik:** SSS cevabına `<img src=x onerror=alert(1)>` ya da `<a href="javascript:alert(1)">` yazılırsa kayıtta temizlenir; randevu linkine `javascript:alert(1)` yazılırsa kayıt reddedilir. (Task 2 ve Task 5 testleri)
3. **Bozuk görsel:** uzantısı `.jpg` ama içeriği metin olan dosya, 9 MB dosya ya da SVG yüklenirse Türkçe hata, diskte ve tabloda iz yok. (Task 3 testi)
4. **Son yönetici:** tek yönetici kendini silmeye ya da editöre düşürmeye çalışırsa reddedilir. (Task 8 testi)
5. **Saklama süresi:** `talepSaklamaAy` 12 iken 13 ay önceki talep, yeni bir talep geldiğinde ya da talepler listesi açıldığında silinir; 11 ay önceki kalır. (Task 7 testi)

---

## Dosya yapısı (yeni/değişen)

```
web/
  drizzle/0002_panel.sql                 # tedavi_kategori.birim, indeksler
  src/
    db/schema.ts                         # json → jsonKolon (MariaDB uyumlu), birim, indeksler, SiteAyar.metin
    lib/panel/yetki.ts                   # PANEL_SITELERI, requireSite, requireYonetici
    lib/panel/yenile.ts                  # yenile(site)
    lib/panel/dogrula.ts                 # guvenliUrl, zorunlu, sayi …
    lib/panel/temizle.ts                 # temizSssHtml, temizBio
    lib/medya.ts                         # medyaKaydet, medyaUrl, medyaSil
    lib/eposta.ts                        # talepBildir (nodemailer; SMTP yoksa sessiz)
    lib/talep-saklama.ts                 # eskiTalepleriSil(site)
    app/panel/(korumali)/layout.tsx      # kabuk: sol menü + site seçici
    app/panel/(korumali)/page.tsx        # ilk izinli siteye yönlendirir
    app/panel/(korumali)/[site]/{page,ayarlar,medya,tedaviler,sss,instagram,hakkimda,talepler}/…
    app/panel/(korumali)/kullanicilar/…
    app/uploads/[...yol]/route.ts        # UPLOAD_DIR'den dosya sunar
    components/panel/*.tsx               # Sirala (sürükle), SilDugmesi, MedyaSec, Liste alanları
    styles/panel.css
  test/panel-*.test.ts
```

---

### Task 1: Panel kabuğu, site yetkisi ve küçük giriş düzeltmeleri

**Files:**
- Create: `web/src/lib/panel/{yetki,yenile}.ts`, `web/src/app/panel/(korumali)/[site]/page.tsx`, `web/src/components/panel/{Menu,SiteSecici}.tsx`, `web/src/styles/panel.css`
- Modify: `web/src/app/panel/(korumali)/{layout,page}.tsx`, `web/src/lib/auth/{session,login}.ts`, `web/src/app/panel/giris/{page,actions}.ts(x)`, `web/src/db/schema.ts`, `web/.env.example`
- Test: `web/test/panel-yetki.test.ts`, `web/test/auth.test.ts` (ek), `web/test/db.test.ts` (ek)

**Interfaces:**
- Produces: `PANEL_SITELERI`, `type PanelSite = "jehat" | "betul"`; `requireSite(site: string): Promise<{ kullanici: OturumKullanici; site: PanelSite }>`; `requireYonetici(): Promise<OturumKullanici>`; `yenile(site: PanelSite): void`; `jsonKolon<T>()` — Drizzle `customType`: yazarken `JSON.stringify`, okurken değer string ise `JSON.parse` (MariaDB'de JSON = LONGTEXT), nesne ise olduğu gibi; şemadaki tüm `json()` kolonları buna geçer (DDL değişmez, göç gerekmez — `drizzle-kit generate` boş fark üretmeli).
- Pano (`/panel/<site>`): okunmamış talep sayısı, tedavi sayısı (yayında / toplam), son 5 talep (ad, tarih), "Siteyi görüntüle" linki (`https://<siteDomain>`; yerelde `/`).

- [ ] **Step 1: Test yaz.** `requireSite`: oturumsuz → `/panel/giris` yönlendirmesi; `scarlet` ya da `yok` → 404; yönetici her iki siteye girer (siteler listesine bakılmaksızın); yalnız `betul`'e atanmış editör `jehat` → 404, `betul` → geçer. `requireYonetici`: editör → 404. Oturum kimliği DB'de `sha256(çerez değeri)` olarak saklanır (DB'deki `oturum.id` çerez değerine eşit değil, uzunluk 64); eski düz oturumlar geçersizdir. Giriş yapmış kullanıcı `/panel/giris`'e gelince `/panel`'e yönlenir. Geçersiz oturumla çıkış çerezi yine siler. `jsonKolon`: string `'{"a":1}'` okunduğunda `{a:1}`; nesne olduğu gibi. Menü sırası: Pano · Tedaviler · SSS ve Konular · Instagram · Hakkımda · Form talepleri · Medya · Site ayarları · Kullanıcılar (yalnız yönetici) — spec'teki "Blog" Plan 5'te eklenir.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3: Uygula.** `/panel` → kullanıcının izinli ilk sitesi (tercihen isteğin geldiği alan adının sitesi; Scarlet alanından gelinirse `jehat`). Site seçici yalnız izinli siteleri listeler ve aynı modülde diğer siteye geçer. Giriş sayfasının dummy hash'i modül yüklenirken üretilir (ilk istek zamanlama farkı). `slug.ts` regex'indeki ham birleştirici karakterler `̀-ͯ` kaçışıyla yazılır. `.env.example`'dan kullanılmayan `SESSION_SECRET` çıkar; `UPLOAD_DIR`, `MEDIA_BASE_URL`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` eklenir. Panel CSS: sade, okunur, 1100 px'e kadar iki sütun (menü + içerik), mobilde tek sütun.
- [ ] **Step 4:** `npm test`, `tsc`, `eslint`, `npm run build` temiz; dev sunucuda giriş → `/panel/jehat` panosu, site seçiciyle Betül'e geçiş; `drizzle-kit generate` yeni göç üretmez.
- [ ] **Step 5: Commit** `feat: panel kabuğu ve site yetkisi`

---

### Task 2: Site ayarları

**Files:**
- Create: `web/src/app/panel/(korumali)/[site]/ayarlar/{page,actions}.tsx|ts`, `web/src/lib/panel/dogrula.ts`
- Modify: `web/src/db/schema.ts` (yalnız tip: `SiteAyar.metin`), `web/src/data/doktor.ts`, `web/scripts/seed.ts`
- Test: `web/test/panel-ayarlar.test.ts`

**Interfaces:**
- Consumes: `requireSite`, `yenile` (Task 1).
- Produces: `guvenliUrl(deger: string): boolean` (Global Constraints kuralı; boş dize geçerli), `ayarKaydet(site: string, form: FormData): Promise<{ ok: true } | { ok: false; hatalar: Record<string, string> }>`. `SiteAyar.metin?: SiteMetin` — Plan 1'in `METIN` sabitindeki alanlar (`data/doktor.ts`) artık `site_ayar`'da; `getDoktorSayfa` `ayar.metin ?? METIN[site]` okur, tohum `metin`'i sabitten yazar.
- Form bölümleri: Kimlik (ad, unvan), İletişim (telefon, whatsapp, eposta, adres, kurum, randevuUrl), Sosyal (instagram, tiktok, youtube), Hero (üst, başlık, vurgu, alt, deneyim değer/etiket, portre — medya seçicisi Task 3'te bağlanır, şimdilik metin alanı), Öne çıkan 4 kutu (no, başlık, alt, hedef), Footer (hizmetler listesi: slug/etiket/popüler; uyarı metni), Sayfa metinleri (`metin` alanları), KVKK (sorumlu, adres, eposta), SEO (başlık, açıklama), Bildirim e-postaları (virgülle), Talep saklama (ay, 1–60), Bakım modu (onay kutusu).

- [ ] **Step 1: Test yaz.** Geçerli kayıt `site_ayar`'ı günceller ve `revalidateTag("site:jehat")` çağrılır; `randevuUrl = "javascript:alert(1)"` → hata `randevuUrl: "Geçerli bir bağlantı girin (https://…)."`, kayıt değişmez; `footerUyari` boş → "Bu alan boş bırakılamaz."; `talepSaklamaAy` 0 ya da 61 → hata; footer listesinde boş etiketli ve slug'sız satır → hata; aynı etiket iki kez → hata; bildirim e-postalarında geçersiz adres → hata; `bakim` işaretsiz → `false` kaydedilir; `getDoktorSayfa` `ayar.metin` varsa onu kullanır (test DB'de `metin.slogan` değiştirilip çıktıda görülür). `guvenliUrl` tablo testi: `https://x`, `tel:4447799`, `mailto:a@b.c`, `/hakkimda`, `#iletisim`, `""` true; `javascript:x`, ` javascript:x`, `JAVASCRIPT:x`, `data:text/html,x`, `//evil.com` false.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3: Uygula.** Kategori birim kelimesi bu task'ta değil (Task 4). Form tek sayfa, bölüm başlıklı; hatalar alanın altında; kayıt sonrası "Kaydedildi" bildirimi (`useActionState`).
- [ ] **Step 4:** `npm test` vb. temiz; dev sunucuda Jehat telefonu değiştirilip ana sayfada hemen (60 sn beklemeden) görülür, sonra geri alınır.
- [ ] **Step 5: Commit** `feat: panel site ayarları`

---

### Task 3: Medya

**Files:**
- Create: `web/src/lib/medya.ts`, `web/src/app/uploads/[...yol]/route.ts`, `web/src/app/panel/(korumali)/[site]/medya/{page,actions}.tsx|ts`, `web/src/components/panel/MedyaSec.tsx`
- Modify: `web/package.json` (`sharp`), ayarlar formu (portre/foto alanlarına `MedyaSec`)
- Test: `web/test/panel-medya.test.ts`

**Interfaces:**
- Produces: `medyaKaydet(site: PanelSite, dosya: File): Promise<{ ok: true; medya: { id: number; url: string } } | { ok: false; hata: string }>`; `medyaUrl(dosya: string): string` (`MEDIA_BASE_URL` + `/` + göreli yol); `medyaSil(site, id)`; `MedyaSec({ site, name, deger })` — seçili görselin önizlemesi + site medyasından seçim + yükleme; form alanına URL yazar. `GET /uploads/<göreli yol>`: `UPLOAD_DIR` altından yalnız `.webp` sunar, `..` ve mutlak yolları reddeder (404), `Cache-Control: public, max-age=31536000, immutable`.

- [ ] **Step 1: Test yaz.** Geçerli PNG (test içinde `sharp` ile üretilen 3000×1000) → WebP, 2000×667, `medya` kaydı (site, mime `image/webp`, boyut, genişlik/yükseklik, özgün ad), dosya `UPLOAD_DIR/<site>/<yyyy>/<mm>/` altında; `.jpg` adlı metin dosyası → "Dosya bir görsel değil." ve diskte/tabloda iz yok; 9 MB → "Dosya en fazla 8 MB olabilir."; SVG → "Yalnız JPG, PNG ya da WebP yüklenebilir."; route `../../etc/passwd`, `%2e%2e/x` → 404; başka sitenin medyasını silme → kayıt kalır. Testler `UPLOAD_DIR`'i geçici klasöre ayarlar.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3: Uygula.** Dosya türü uzantıdan değil `sharp` meta verisinden belirlenir. Medya sayfası: ızgara, alt metin düzenleme, kopyalanabilir adres, silme (onaylı). Dosya adı `randomBytes(12).toString("hex")`.
- [ ] **Step 4:** `npm test` vb. temiz; dev sunucuda görsel yüklenip ayarlarda portre olarak seçilir, ana sayfada görünür, sonra eski portreye dönülür.
- [ ] **Step 5: Commit** `feat: panel medya`

---

### Task 4: Tedaviler ve kategoriler

**Files:**
- Create: `web/drizzle/0002_panel.sql` (+ meta), `web/src/app/panel/(korumali)/[site]/tedaviler/{page,actions}.tsx|ts`, `…/tedaviler/[id]/page.tsx`, `…/tedaviler/kategori/[id]/page.tsx`, `web/src/app/panel/(korumali)/[site]/onizleme/tedavi/[id]/page.tsx`, `web/src/components/panel/{Sirala,SilDugmesi,ListeAlani}.tsx`
- Modify: `web/src/db/schema.ts`, `web/src/data/doktor.ts`, `web/scripts/seed.ts`
- Test: `web/test/panel-tedavi.test.ts`

**Interfaces:**
- Consumes: Task 1–3.
- Produces: göç `0002`: `tedavi_kategori.birim varchar(40) null`, indeksler `form_talep(site, olusturma)`, `oturum(bitis)`, `tedavi(site, sira)`. Kart sayacı birimi kategori adından değil `kategori.birim ?? metin.birim.varsayilan`'dan gelir (tohum Jehat "Medikal Estetik" için "uygulama" yazar; `METIN.birim.kategori` kalkar). `siraKaydet(site, tablo: "tedavi" | "tedavi_kategori" | "sss" | "konu" | "video", idler: number[])` — yalnız o sitenin kayıtları, sıra = dizideki konum; `Sirala` (`'use client'`, HTML5 sürükle-bırak, klavyeyle ↑/↓ düğmeleri) bunu çağırır.
- Tedavi formu: ad, slug (boşsa `slugify(ad)`; site içinde benzersiz), kategori, yayında, ana sayfada öne çıkar + öne çıkan sırası, kısa açıklama, kapak (`MedyaSec`), SEO başlık/açıklama, detay yayında; detay alanları: başlık, özet, kısaca (etiket/değer satırları), hakkında (paragraflar), uygunluk girişi + liste, süreç (başlık/metin adımları), iyileşme (paragraflar), SSS (soru/cevap — düz metin), son güncelleme tarihi (`detay.guncelleme`, ISO tarih; detay sayfası sabit `30 Kasım 2026` yerine bunu gösterir, boşsa sabit). `ListeAlani` satır ekle/sil/taşı yapan tekrar eden alan bileşeni.

- [ ] **Step 1: Test yaz.** Yeni tedavi kaydı → listede ve (detay yayındaysa) `/tedaviler/<slug>` verisinde; aynı slug → "Bu adres bu sitede zaten kullanılıyor."; slug `Göğüs Dikleştirme` → `gogus-diklestirme`; detay yayında ama başlık/hakkında boş → "Detay sayfası için başlık ve en az bir paragraf gerekli."; `siraKaydet` başka sitenin id'sini içerirse hiçbir şey değişmez; kategori silme içinde tedavi varken → "Önce bu kategorideki tedavileri taşıyın ya da silin."; tedavi silme → kayıt yok, `revalidateTag` çağrıldı; `birim` göçü sonrası Jehat Medikal kartı "08 uygulama", diğerleri "tedavi" (Plan 1 çıktısıyla aynı); önizleme sayfası yayında olmayan detayı yalnız oturumla çizer (oturumsuz → giriş), `noindex`; `0002` göçü `_test` DB'ye uygulanır ve `0000`/`0001` dosyaları değişmemiş (git diff yok).
- [ ] **Step 2:** FAIL.
- [ ] **Step 3: Uygula.** Liste: kategori başlıkları altında tedaviler, sürükle-sırala, yayında/detay rozetleri, "Düzenle", "Sitede gör". Önizleme detay sayfası bileşenlerini (Plan 2 `components/tedavi`) kaydedilmiş taslak veriyle çizer.
- [ ] **Step 4:** `npm test`, `tsc`, `eslint`, `npm run build` temiz; dev sunucuda bir tedavinin özeti değiştirilip detay sayfasında hemen görülür, sıra değişikliği ana sayfa kartında görülür, sonra geri alınır.
- [ ] **Step 5: Commit** `feat: panel tedaviler`

---

### Task 5: SSS, Sık sorulan konular, Instagram

**Files:**
- Create: `web/src/lib/panel/temizle.ts`, `web/src/app/panel/(korumali)/[site]/{sss,instagram}/{page,actions}.tsx|ts`
- Modify: `web/package.json` (`sanitize-html`)
- Test: `web/test/panel-icerik.test.ts`

**Interfaces:**
- Consumes: `Sirala`, `SilDugmesi`, `MedyaSec`, `siraKaydet`, `guvenliUrl`.
- Produces: `temizSssHtml(html: string): string`, `temizBio(html: string): string` (Global Constraints izin listeleri). SSS ve Konular aynı sayfada iki sekme; her kayıt soru + cevap; Instagram: url, başlık, kapak.

- [ ] **Step 1: Test yaz.** `temizSssHtml`: `<strong>a</strong>` aynen; `<img src=x onerror=alert(1)>` → `""`; `<a href="javascript:alert(1)">x</a>` → `<a>x</a>`; `<a href="/kvkk" target="_blank" onclick="x">K</a>` → `<a href="/kvkk">K</a>`; `<script>x</script>y` → `y`. `temizBio`: `<em>x</em><strong>y</strong>` → `x<strong>y</strong>`. SSS kaydı temizlenmiş cevabı yazar; konu cevabı düz metin (HTML etiketleri kaçırılmış olarak çizilir); video url `https://www.instagram.com/…` dışı bir `javascript:` → hata; video url Instagram değilse uyarı değil hata: "Instagram gönderi bağlantısı girin."; sıralama ve silme `revalidateTag` çağırır.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3: Uygula.** SSS cevabı için çok satırlı metin alanı + "kalın" ve "bağlantı" için kısa yardım metni (zengin editör yok). Tohumdaki mevcut SSS HTML'i temizleyiciden geçince değişmemeli (test: tohum cevapları `temizSssHtml` sonrası eşit).
- [ ] **Step 4:** `npm test` vb. temiz; dev sunucuda SSS sırası değiştirilip ana sayfada görülür, geri alınır.
- [ ] **Step 5: Commit** `feat: panel SSS, konular ve Instagram`

---

### Task 6: Hakkımda

**Files:**
- Create: `web/src/app/panel/(korumali)/[site]/hakkimda/{page,actions}.tsx|ts`
- Modify: `web/src/db/schema.ts` (yalnız tip: `OzgecmisKayit.yil` etiketi "Yıl / not")
- Test: `web/test/panel-hakkimda.test.ts`

**Interfaces:**
- Consumes: `ListeAlani`, `MedyaSec`, `temizBio`, `guvenliUrl`.
- Produces: tek form, iki bölüm: "Ana sayfa bölümü" (`ozgecmis.veri`: tanıtım, eğitim ve çalışma kayıtları — "Yıl / not", başlık, güncel mi; diller; sertifikalar) ve "Hakkımda sayfası" (`veri.sayfa`: üst, başlık, vurgu, lead, rozet, rol, bilgiler, bio, eğitim, deneyim, ilgi başlığı + liste, sertifikalar, yayınlar (url `guvenliUrl`), diller, e-posta göster, seo, cta).

- [ ] **Step 1: Test yaz.** Kayıt `ozgecmis`'i günceller; `bio`'ya `<script>` ve `<em>` yazılırsa yalnız `<strong>` kalır; yayın url'si `javascript:` → hata; sayfa çıktısında (Plan 2 `hakkimda` bileşenleri) yeni deneyim satırı görünür; boş `sertifikalar` → bölüm çizilmez ve numaralar kayar (Plan 2 davranışı korunur).
- [ ] **Step 2:** FAIL.
- [ ] **Step 3: Uygula.**
- [ ] **Step 4:** `npm test` vb. temiz; dev sunucuda bir deneyim satırı eklenip `/hakkimda`'da görülür, geri alınır.
- [ ] **Step 5: Commit** `feat: panel hakkımda`

---

### Task 7: Form talepleri, bildirim ve saklama süresi

**Files:**
- Create: `web/src/lib/{eposta,talep-saklama}.ts`, `web/src/app/panel/(korumali)/[site]/talepler/{page,actions}.tsx|ts`, `…/talepler/csv/route.ts`, `…/talepler/[id]/page.tsx`
- Modify: `web/src/app/api/talep/route.ts`, `web/package.json` (`nodemailer`)
- Test: `web/test/panel-talep.test.ts`

**Interfaces:**
- Produces: `eskiTalepleriSil(site: PanelSite): Promise<number>` — `olusturma < now() - talepSaklamaAy ay` olanları siler; `/api/talep` başarılı kayıttan sonra ve talepler listesi açılınca çağrılır (ayrı zamanlanmış iş yok — `// ponytail:` yorumu, trafiksiz sitede silme gecikir, gerekirse Hostinger cron). `talepBildir(site, talep): Promise<void>` — `SMTP_HOST` yoksa hiçbir şey yapmaz; varsa `ayar.eposta` + `bildirimEpostalari` adreslerine konu "Yeni form talebi — <ayar.ad>", gövde ad/telefon/e-posta/işlem/mesaj/tarih ve panel linki; gönderim hatası talebi geri almaz, yalnız sabit metin günlüğe yazılır (kişisel veri günlüğe yazılmaz). CSV: `GET /panel/<site>/talepler/csv` (yetkili), UTF-8 BOM, `;` ayraç, başlıklar `Tarih;Ad;Telefon;E-posta;İşlem;Mesaj;Okundu`, hücreler `"` ile çevrili ve `=`, `+`, `-`, `@` ile başlayan hücrelerin başına `'` eklenir (CSV enjeksiyonu).

- [ ] **Step 1: Test yaz.** Saklama: 13 ay önceki talep silinir, 11 ay önceki kalır, başka sitenin eski talebi o sitenin çağrısında silinmez. Liste: yeni → eski, "Okunmamış" filtresi, okundu işaretleme, silme (onaylı). Detay sayfası açılınca okundu olur. CSV: başlık satırı, BOM, `=1+1` adlı talep `'=1+1` olarak, başka sitenin talepleri yok, editör başka sitenin CSV'sini alamaz (404). Bildirim: `SMTP_HOST` yokken `/api/talep` 201 ve gönderim denenmez; varken `nodemailer` taşıyıcısı mock'lanır, alıcılar `ayar.eposta` + bildirim listesi; taşıyıcı hata fırlatırsa yine 201 ve `console.error` yalnız sabit metinle çağrılır.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3: Uygula.** KVKK metni (Plan 2) zaten saklama ve bildirimden söz ediyor; metin değişmez.
- [ ] **Step 4:** `npm test` vb. temiz; dev sunucuda form gönderilip panelde görülür, CSV indirilir (Excel'de Türkçe karakterler doğru), test talebi silinir.
- [ ] **Step 5: Commit** `feat: panel form talepleri, bildirim ve saklama`

---

### Task 8: Kullanıcılar

**Files:**
- Create: `web/src/app/panel/(korumali)/kullanicilar/{page,actions}.tsx|ts`, `…/kullanicilar/[id]/page.tsx`
- Modify: `web/src/lib/auth/password.ts` (scrypt parametreleri hash'e yazılır), `docs/superpowers/plans/2026-11-30-nextjs-temel-ertelenenler.md`
- Test: `web/test/panel-kullanici.test.ts`, `web/test/auth.test.ts` (ek)

**Interfaces:**
- Consumes: `requireYonetici`, `hashPassword`.
- Produces: kullanıcı ekle (e-posta, geçici parola ≥ 10 karakter, rol, siteler), düzenle (rol, siteler), parola sıfırla (kullanıcının oturumları kapanır), sil. Parola biçimi `scrypt$N$r$p$<tuz>$<hash>`; `verifyPassword` eski `scrypt$<tuz>$<hash>` biçimini de doğrular (Node varsayılanları N=16384, r=8, p=1) ve yeni hash'ler `N=131072` (`maxmem` buna göre) kullanır.

- [ ] **Step 1: Test yaz.** Editör kullanıcılar sayfasını açamaz ve action'ları çağıramaz (404); yönetici editör ekler (e-posta küçük harfe çevrilir, aynı e-posta → "Bu e-posta zaten kayıtlı."); en az bir site seçilmeden editör kaydedilemez; tek yönetici kendini silemez ve editöre düşüremez → "Sistemde en az bir yönetici kalmalı."; parola sıfırlanınca o kullanıcının oturum kayıtları silinir; eski biçimli hash doğrulanır, yeni hash `scrypt$131072$8$1$` ile başlar; silinen kullanıcının oturumu geçersiz.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3: Uygula.** Ertelenenler belgesi: "Plan 4" bölümü kapandı olarak işaretlenir; Scarlet maddeleri "Scarlet (ertelendi, `nextjs-scarlet` dalı)" başlığına taşınır; kalan bilinçli ertelemeler (ör. zengin metin editörü yok, zamanlanmış saklama işi yok) Plan 5'e yazılır.
- [ ] **Step 4:** `npm test`, `tsc`, `eslint`, `npm run build` temiz; dev sunucuda editör oluşturulup yalnız atandığı siteyi gördüğü doğrulanır, sonra silinir.
- [ ] **Step 5: Commit** `feat: panel kullanıcılar`
