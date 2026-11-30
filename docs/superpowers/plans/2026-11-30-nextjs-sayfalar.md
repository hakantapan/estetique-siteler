# Doktor Alt Sayfaları, KVKK, Bakım ve Güvenlik — Uygulama Planı (Plan 2/5)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Jehat ve Betül sitelerinde Hakkımda, 64 tedavi detay sayfası ve KVKK sayfaları veritabanından çalışır; çerez penceresi, bakım modu, güvenlik başlıkları, eski `.html` yönlendirmeleri, sitemap/robots/404 yerindedir.

**Architecture:** Plan 1'in tek Next.js uygulaması (`web/`) üzerine kurulur. Ana sayfanın nav/CTA/footer/mobil menü/betik parçaları ortak bir kabuğa alınır; alt sayfalar bu kabuğu kullanır. Detay içeriği `scripts/hizmetler/*.json`'dan tohumlanır. Bakım bayrağını proxy veritabanından kısa önbellekle okur. Başlıklar ve yönlendirmeler `next.config.ts`'te.

**Tech Stack:** Next.js 16.4 (App Router, `src/proxy.ts`), React 19, TypeScript strict, Drizzle 0.45 + mysql2, MySQL 8 (yerelde Docker, port 3307), Vitest 5, cheerio (yalnız tohum).

**Spec:** `docs/superpowers/specs/2026-11-30-nextjs-panel-design.md` · Devredilenler: `docs/superpowers/plans/2026-11-30-nextjs-temel-ertelenenler.md` ("Plan 2" bölümü bu planda kapanır)

## Global Constraints

- Plan 1'deki tüm kısıtlar geçerli: Node `>=22.12` (`package.json` engines), Türkçe arayüz, Tailwind/bileşen kütüphanesi yok, hasta yorumu/puan/rozet yok, testler yalnız `_test` ile biten veritabanında.
- Görünüm yeniden tasarlanmaz. CSS kaynakları: detay sayfası → `scripts/hizmet_sayfalari.py` içindeki `CSS` sabiti; Hakkımda → `doktor-jehat-kizilkan.html` / `doktor-betul-kizilkan.html` `<style>` bloğu; politika sayfaları ve pencere → `scripts/site-parts/kvkk.css`.
- Sayfalar arası bağlantılar düz `<a>` (Next `<Link>` değil): her sayfa kendi CSS'ini yüklediği için istemci tarafı geçişte stiller karışmamalı.
- Footer uyarısı her sayfada (detay, Hakkımda, politika sayfaları dahil): "Sitede yer alan konular bilgilendirme amaçlı olup hekimin kişisel tercihlerini de içermektedir. Muayenenin yerini tutmaz. Reklam amaçlı kullanılamaz."
- KVKK metinleri kodda şablondur; değişken kısımlar (`ayar.kvkk.sorumlu/adres/eposta`, `ayar.kurum`, `ayar.talepSaklamaAy`) ayarlardan gelir. Metinler taslaktır; yayından önce doktor/hukukçu onayı gerekir (sayfada uyarı gösterilmez, bu not plan sonunda kullanıcıya iletilir).
- Veri okuyan testler: `beforeAll`'da test veritabanını `seedSite` (ve gerekirse `seedDetay`/`seedHakkimda`) ile doldurur; `vi.mock("next/cache", () => ({ unstable_cache: (f: unknown) => f, revalidateTag: () => {} }))` ile önbellek devre dışı; `next/headers` gerektiğinde mock'lanır. Bileşen çıktısı `react-dom/server` `renderToStaticMarkup` ile (ek paket yok).
- `0000` ve `0001` göçleri düzenlenmez; şema değişikliği gerekirse yeni göç. Bu planda JSON alanlara eklenen tipler göç gerektirmez.
- Eski HTML dosyaları ve `scripts/` silinmez; başka bir oturum `jehat-kizilkan/*.html`, `betul-kizilkan/*.html`, `scripts/hizmet_sayfalari.py` dosyalarını düzenliyor olabilir: bunlara yazma, commit'e alma. Yalnızca `web/` ve `docs/` stage edilir.

## Review Focus

1. **Detayı kapalı tedavi:** `detayYayinda=false` ya da `yayinda=false` olan bir tedavinin `/tedaviler/<slug>` adresi 404 verir; menü, kart ve footer linki `/#iletisim`'e gider; sitemap'te yoktur. (Task 2 ve Task 3 testleri)
2. **Bakımdaki site:** bakım açıkken `/`, `/hakkimda`, `/tedaviler/x`, `/api/talep` → 503 bakım; `/kvkk`, `/gizlilik`, `/cerez-politikasi`, `/acik-riza`, `/panel/giris`, `/img/...` açık. `site_ayar` kaydı olmayan site bakımdadır. (Task 6 testi)
3. **Eski adresler:** `/burun-estetigi.html` → `/tedaviler/burun-estetigi` (308), `/hakkimda.html` ve `/doktor-jehat-kizilkan.html` → `/hakkimda`, `/kvkk.html` → `/kvkk`, `/index.html` → `/`. (Task 7 testi)
4. **Alt sayfadan bölüm linki:** detay ya da Hakkımda sayfasında nav "SSS", "İletişim", "Hizmetler" tıklanınca ana sayfanın ilgili bölümüne gider (bugün `#sss` aynı sayfada boşa düşer). (Task 1 testi)
5. **Form rızası:** "Aydınlatma Metni'ni okudum" işaretli ama açık rıza işaretsiz → 400 ve Türkçe hata, kayıt yok. (Task 5 testi)

---

## Dosya yapısı (yeni/değişen)

```
web/
  next.config.ts                         # headers(), redirects()  (Task 7)
  scripts/seed.ts                        # + seedDetay, seedHakkimda, boş liste koruması
  public/img/<site>/tedavi/<slug>.webp   # <doktor>-kizilkan/img/tedavi'den kopya
  src/
    proxy.ts                             # bakım kontrolü (Task 6)
    lib/bakim.ts                         # bakimdaMi(site) — 30 sn önbellek
    lib/politika.ts                      # politika metin şablonları
    data/doktor.ts                       # + getTedaviDetay, getHakkimda; tedavi listelerine detayYayinda
    components/doktor/Kabuk.tsx          # ortak <head> bağlantıları + Cta + Footer + MobilMenu + Betikler + KvkkPencere
    components/doktor/KvkkPencere.tsx    # 'use client' çerez/bilgi penceresi + politika modalı
    components/tedavi/*.tsx              # detay sayfası bölümleri
    components/hakkimda/*.tsx
    app/hakkimda/page.tsx
    app/tedaviler/[slug]/page.tsx
    app/(politika)/{kvkk,acik-riza,gizlilik,cerez-politikasi}/page.tsx  + layout.tsx
    app/bakim/page.tsx                   # doktor siteleri için de
    app/sitemap.ts  app/robots.ts  app/not-found.tsx
    styles/tedavi.css  styles/hakkimda.css  styles/politika.css
  test/*.test.ts
```

---

### Task 1: Ortak doktor kabuğu ve site-dışı bağlantılar

**Files:**
- Create: `web/src/components/doktor/Kabuk.tsx`
- Modify: `web/src/components/doktor/{DoktorAnaSayfa,Nav,Footer,Hero,Uzmanlik,Sss,Seritler,yardimci}.tsx|ts`, `web/src/proxy.ts` (yalnız test için dokunulmaz), `web/vitest.config.ts`
- Test: `web/test/kabuk.test.tsx`, `web/test/site.test.ts` (ek)

**Interfaces:**
- Consumes: `DoktorSayfa` (`@/data/doktor`), mevcut `Nav`, `Footer`, `Cta`, `MobilMenu`, `Betikler`.
- Produces: `Kabuk({ s, children }: { s: DoktorSayfa; children: React.ReactNode })` — yazı tipi ve intl-tel-input `<link>`'leri, `children`, `Cta`, `Footer`, `MobilMenu`, `Betikler`. Nav `children`'ın içinde kalır (sayfa kendi hero'sunu çizer). `yardimci.ts`: `bolum(id: "hizmetler"|"iletisim"|"sss"|"hero") => string` → `"/#<id>"` (hero için `"/"`); `POLITIKA = { kvkk: "/kvkk", acikRiza: "/acik-riza", gizlilik: "/gizlilik", cerez: "/cerez-politikasi" }`.

- [ ] **Step 1: Test yaz.** `kabuk.test.tsx` (vitest `environment: node`, `react-dom/server` `renderToStaticMarkup`): tohumlanmış test veritabanından `getDoktorSayfa("jehat")` ile `Kabuk` çizilir; çıktıda `href="#sss"`, `href="#iletisim"`, `href="#hizmetler"`, `href="#"` **yok**; `href="/#sss"`, `href="/kvkk"`, `href="/gizlilik"`, `href="/cerez-politikasi"` **var**; footer uyarısı metni var. `site.test.ts`'e: `getSiteKey()` — `next/headers` `x-site: betul` ile `"betul"`, başlıksız ya da `x-site: evil` ile `notFound` fırlatır (Next'in `NEXT_HTTP_ERROR_FALLBACK;404` digest'i).
- [ ] **Step 2:** `npx vitest run test/kabuk.test.tsx test/site.test.ts` → FAIL (`Kabuk` yok).
- [ ] **Step 3: Uygula.** Bileşenlerdeki tüm `#hizmetler|#iletisim|#sss|#hero` hedeflerini `bolum()` ile mutlak yap (ana sayfada `/#sss` aynı belgede kaydırır, alt sayfada ana sayfaya gider). Footer'daki `href="#"` politika linkleri: KVKK → `/kvkk`, Gizlilik → `/gizlilik`, Çerez → `/cerez-politikasi`; "Şartlar" ve "Sitemap" kaldırılır (karşılığı yok; Sitemap `/sitemap.xml` insan sayfası değil). `DoktorAnaSayfa` `Kabuk` kullanır. `vitest.config.ts` `.env` okumasındaki çıplak `catch {}` yalnız `ENOENT`'i yutar, diğerini fırlatır. `react-dom/server` için ek paket kurulmaz (React 19 içinde).
- [ ] **Step 4:** `npm test`, `npx tsc --noEmit`, `npx eslint src test` → hepsi temiz. `npx tsx scripts/parity.ts` (Plan 1 betiği) çalışan dev sunucusuna karşı: yeni farklar yalnızca `#x → /#x` ve politika linkleri.
- [ ] **Step 5: Commit** `git add web/` → `feat: ortak doktor kabuğu ve mutlak bölüm linkleri`

---

### Task 2: Tedavi detay tohumu ve detay-bilinçli linkler

**Files:**
- Modify: `web/scripts/seed.ts`, `web/src/data/doktor.ts`, `web/src/components/doktor/{yardimci,Nav,Uzmanlik,Footer}.ts(x)`, `web/test/seed.test.ts`
- Create: `web/public/img/{jehat,betul}/tedavi/*.webp` (kopya)

**Interfaces:**
- Consumes: `scripts/hizmetler/<doktor>-*.json` (alanlar: `slug, name, kategori, baslik, aciklama, ozet, kunye[[etiket,deger]], hakkinda[], uygun_giris, uygun[], surec[[baslik,metin]], iyilesme[], sss[[soru,cevap]]`), `TedaviDetay` tipi (`@/db/schema`).
- Produces: `seedDetay(site: DoktorSite, jsonDosyalari: string[]): Promise<{ detay: number; kapak: number }>` (`scripts/seed.ts`, CLI `seedSite`'tan sonra çağırır). `TedaviDetay`'a eklenen isteğe bağlı alanlar: `baslik?: string` (h1), `ozet?: string` (hero alt metni). `kisaAciklama` = JSON `aciklama` (meta description). Tedavi listelerindeki her öğe artık `{ ad, slug, detay: boolean }`; `tedaviHref(t: { slug: string; detay: boolean }) => string` → detay açıksa `/tedaviler/<slug>`, değilse `"/#iletisim"`.

- [ ] **Step 1: Test yaz** (`seed.test.ts` ek): tohumdan sonra Jehat'ta `detayYayinda=true` olan 49, Betül'de 15 tedavi; `liposuction` detayında `kisaca[0]` = `{ etiket: "Ameliyat süresi", deger: "1–3 saat" }`, `surec.length >= 1`, `sss.length >= 1`, `baslik` = "Liposuction (Yağ Aldırma)"; `kapak` = `/img/jehat/tedavi/liposuction.webp` ve dosya `public/` altında var; JSON'da olup veritabanında olmayan slug tohumu hata ile durdurur (sessizce atlamaz); `seedSite` boş SSS/konu/video listesiyle çağrılınca hata vermez (`values([])` koruması). Mevcut `not.toBe("")` kontrolleri `toBeTruthy()` olur. `yardimci` testi: `tedaviHref({slug:"x",detay:false})` → `"/#iletisim"`.
- [ ] **Step 2:** `npx vitest run test/seed.test.ts` → FAIL.
- [ ] **Step 3: Uygula.** `seedDetay` tek işlemde (transaction) slug ile eşleyip `detay`, `detayYayinda=true`, `kisaAciklama`, `kapak` yazar; kapak yalnızca kaynak görsel varsa (`<doktor>-kizilkan/img/tedavi/<slug>.webp`, `web/public/img/<site>/tedavi/`'ye kopyalanır). `getDoktorSayfa` tedavi seçimine `detayYayinda` ekler; Nav menüsü, kartlar ve footer `tedaviHref` kullanır. CLI: `npx tsx scripts/seed.ts` her iki doktor için `seedSite` + `seedDetay`.
- [ ] **Step 4:** `npm test` temiz; dev veritabanında `npx tsx scripts/seed.ts` çıktısı jehat `{detay: 49, kapak: N}`, betul `{detay: 15, kapak: M}` (N+M = 64'ten az olabilir: 67 dosyanın eşleşmeyenleri raporlanır).
- [ ] **Step 5: Commit** `feat: tedavi detay içeriği tohumu`

---

### Task 3: Tedavi detay sayfası `/tedaviler/[slug]`

**Files:**
- Create: `web/src/app/tedaviler/[slug]/page.tsx`, `web/src/components/tedavi/{TedaviHero,Kunye,Icerik,Digerleri}.tsx`, `web/src/styles/tedavi.css`
- Modify: `web/src/data/doktor.ts`
- Test: `web/test/tedavi.test.ts`

**Interfaces:**
- Consumes: `Kabuk`, `Nav` (Task 1); `tedaviHref` (Task 2); `getDoktorSayfa`.
- Produces: `getTedaviDetay(site: DoktorSite, slug: string): Promise<TedaviSayfa | null>` — `null` ise tedavi yok, yayında değil ya da `detayYayinda=false`. `TedaviSayfa = { tedavi: { ad, slug, kapak, kisaAciklama, seoBaslik, seoAciklama, detay: TedaviDetay }, kategori: { ad }, kardesler: { ad, slug, detay }[] }`; aynı `site:<key>` etiketi ve 60 sn ile önbellekli.

- [ ] **Step 1: Test yaz** (`tedavi.test.ts`): `getTedaviDetay("jehat","liposuction")` dolu, `kardesler` aynı kategoriden ve kendisi hariç; `getTedaviDetay("jehat","yok")` ve `getTedaviDetay("betul","liposuction")` (başka sitenin slug'ı) → `null`; test DB'de `detayYayinda=false` yapılan tedavi → `null` (test sonunda geri alır). Sayfa çıktısı (`renderToStaticMarkup` ile bileşenler): JSON-LD `<script type="application/ld+json">` içinde `MedicalWebPage`, `BreadcrumbList`, `FAQPage`; `FAQPage.mainEntity.length` = detaydaki SSS sayısı; metindeki `<` karakteri JSON-LD'de `<` olarak kaçırılmış.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3: Uygula.** İşaretleme ve sınıflar `scripts/hizmet_sayfalari.py` `page()` ile birebir: hero (`.sh`, kırıntı yolu, `em_title` kuralı: parantezli kısım ya da son kelime `<em>`), künye, "Bu sayfada" + doktor kartı, beş bölüm, not, yazar, "Bu başlıktaki diğer işlemler", sonra `Kabuk`'un CTA/footer'ı. Kapak yoksa hero'da doktor portresi (`ayar.portre`). "Son güncelleme" sabit `30 Kasım 2026` (`GUNCELLEME` sabiti; panel Plan 4'te güncelleme tarihi alanı ekleyene kadar). "Bu sayfada" işaretleme betiği `Betikler`'e ya da küçük bir `'use client'` bileşene. `generateMetadata`: başlık `"<detay.baslik> | <ayar.ad>"`, açıklama `kisaAciklama`, canonical `https://<alan adı>/tedaviler/<slug>`, `og:type=article`; `null` → `notFound()`. Alan adı için `lib/site.ts`'e `siteDomain(site: SiteKey): string` eklenir (mevcut `DOMAINS` tersinden). `CSS` sabiti `styles/tedavi.css`'e taşınır (`doktor.css` ile birlikte yalnız bu sayfada).
- [ ] **Step 4:** `npm test` temiz; dev sunucuda `jehat.localhost:3000/tedaviler/liposuction` ve `betul.localhost:3000/tedaviler/akne-mezoterapisi` eski `jehat-kizilkan/liposuction.html` / `betul-kizilkan/akne-mezoterapisi.html` ile yan yana (masaüstü + 375 px) karşılaştırılır; konsolda hata yok; `/tedaviler/yok` 404.
- [ ] **Step 5: Commit** `feat: tedavi detay sayfası`

---

### Task 4: Hakkımda sayfası `/hakkimda`

**Files:**
- Create: `web/src/app/hakkimda/page.tsx`, `web/src/components/hakkimda/{PageHeader,Profil}.tsx`, `web/src/styles/hakkimda.css`
- Modify: `web/src/db/schema.ts` (yalnız tip), `web/scripts/seed.ts`, `web/src/data/doktor.ts`
- Test: `web/test/seed.test.ts` (ek), `web/test/hakkimda.test.tsx`

**Interfaces:**
- Consumes: `Kabuk`, `Nav` (Task 1).
- Produces: `OzgecmisVeri.sayfa?: HakkimdaSayfa` (JSON alan, göç yok):
  ```ts
  type HakkimdaSayfa = {
    ust: string; baslik: string; vurgu: string; lead: string;   // page-header: overline, h1 (+em), lead
    rozet: string; rol: string;                                // pbadge, prole
    bilgiler: { etiket: string; deger: string }[];             // pfacts
    bio: string;                                               // yalnız <strong> içeren HTML
    egitim: { baslik: string; alt: string; etiket: string }[]; // erow
    deneyim: { rol: string; yer: string; yil: string; guncel: boolean }[];
    ilgi: { baslik: string; liste: string[] };                 // "Uzmanlık Alanları" / "Mesleki İlgi Alanları"
    sertifikalar: { ad: string; yil: string }[];               // boşsa bölüm yok
    yayinlar: { baslik: string; kunye: string; url: string }[]; // boşsa bölüm yok
    diller: string[];                                          // "Yabancı Diller" (Türkçe hariç)
    eposta: boolean;                                           // kartta e-posta linki (Betül: true)
  };
  ```
  `seedHakkimda(site: DoktorSite, htmlPath: string): Promise<void>`; `getHakkimda(site): Promise<DoktorSayfa & { hakkimda: HakkimdaSayfa }>`.

- [ ] **Step 1: Test yaz.** Tohum: Jehat `deneyim.length` = 7, `deneyim[0]` = `{ rol: "Plastik Cerrahi Uzmanı", yer: "Central Hospital Kozyatağı · Kadıköy, İstanbul", yil: "Günümüz", guncel: true }`, `sertifikalar` ve `yayinlar` boş, `ilgi.baslik` = "Uzmanlık Alanları"; Betül `sertifikalar.length` = 12, `yayinlar[0].url` = "https://doi.org/10.1080/15569527.2024.2442584", `ilgi.baslik` = "Mesleki İlgi Alanları", `eposta` true; `bio` yalnız `<strong>` etiketi içerir. Çizim: Jehat'ta bölüm numaraları 01–05 ve "Yayınlar" başlığı yok; Betül'de 01–07.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3: Uygula.** Seed `doktor-<doktor>-kizilkan.html`'den cheerio ile okur (kökteki dosyalar; başka oturumun düzenlediği dosyalar değil). Sayfa işaretlemesi eski sayfayla birebir (page-header, `.profile` iki sütun, bölüm numaraları boş bölümler atlanarak sıralı), ardından eski sayfanın `cta-band`'i (metni ve butonları: "Ücretsiz Konsültasyon →" `/#iletisim`, "Sık sorulanlar" `/#sss`) ve `Kabuk`'un footer'ı. Hakkımda sayfasının kendi `<style>` bloğu `styles/hakkimda.css`; `doktor.css` bu sayfada yüklenmez (eski sayfa da kendi bloğunu kullanıyordu). `bio` HTML'i `dangerouslySetInnerHTML` ile basılır — Plan 4 ledger'ına "Hakkımda bio kayıtta temizlenmeli" maddesi eklenir. Metadata: başlık `"Hakkımda | <ayar.ad>"` (eski `<title>` farklıysa onun metni), canonical `/hakkimda`.
- [ ] **Step 4:** `npm test` temiz; dev sunucuda iki `/hakkimda` eski `doktor-*-kizilkan.html` ile yan yana (masaüstü + 375 px); konsol temiz.
- [ ] **Step 5: Commit** `feat: hakkımda sayfası`

---

### Task 5: KVKK sayfaları, bilgi penceresi ve açık rıza onayı

**Files:**
- Create: `web/src/lib/politika.ts`, `web/src/app/(politika)/layout.tsx`, `web/src/app/(politika)/{kvkk,acik-riza,gizlilik,cerez-politikasi}/page.tsx`, `web/src/styles/politika.css`, `web/src/components/doktor/KvkkPencere.tsx`
- Modify: `web/src/components/doktor/{Kabuk,Iletisim}.tsx`, `web/src/lib/form.ts`, `web/src/app/api/talep/route.ts`, `web/src/components/doktor/Betikler.tsx`
- Test: `web/test/politika.test.ts`, `web/test/form.test.ts` (ek)

**Interfaces:**
- Consumes: `SiteAyar.kvkk`, `.kurum`, `.ad`, `.talepSaklamaAy`, `siteDomain` (Task 3).
- Produces: `politikaMetni(tur: "kvkk"|"acik-riza"|"gizlilik"|"cerez-politikasi", ayar: SiteAyar, site: SiteKey): { baslik: string; govde: string }` (`govde` güvenli HTML; ayar değerleri kaçırılarak yerleşir). `validateTalep` girdisinde `riza: boolean` zorunlu.

- [ ] **Step 1: Test yaz.** `politika.test.ts`: dört tür için başlık eski `POLICIES` ile aynı ("KVKK Aydınlatma Metni", "Açık Rıza Metni", "Gizlilik Politikası", "Çerez Politikası"); Jehat KVKK gövdesi `Op. Dr. Jehat Kızılkan`, `info@opdrjehatkizilkan.com`, `Central Hospital Kozyatağı` ve `12 ay` içerir; "veritabanı" ya da "kaydedilir" ifadesi var (talepler saklanıyor); "çerez" metni oturum çerezini (`oturum`, yalnız panel) anar; ayar değerine konan `<script>` gövdede kaçırılmış (`&lt;script&gt;`). `form.test.ts`: `riza` yok/false → 400 `hatalar.riza` = "Açık rıza onayı gerekli.", kayıt yok; ayrıca devredilenler: `content-length: 20000` başlıklı istek gövde okunmadan 400; `x-forwarded-for` yokken `x-real-ip` sınır anahtarı; route catch'te `Error` olmayan fırlatılan değer çökme yerine 500 JSON.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3: Uygula.**
  - Metinler `scripts/site-parts/{kvkk,acik-riza,gizlilik,cerez-politikasi}.html`'den taşınır, şu farklarla güncellenir: form talepleri sitenin sunucusundaki veritabanına kaydedilir ve `talepSaklamaAy` ay sonra silinir; talep bildirimi ayarlardaki e-posta adres(ler)ine gönderilir; yönetim panelinde yalnız giriş yapan yetkililer görür; çerez: ziyaretçiye çerez yazılmaz, yalnızca `localStorage` `kvkk-bilgi-v1`; panel kullanıcıları için zorunlu `oturum` çerezi (30 gün); üçüncü taraflar: Google Fonts (Google LLC) ve jsDelivr (telefon alanı bileşeni) — `i.pravatar.cc` ve Unsplash çıkarılır. `hospital_note` / `hospital_transfer` cümleleri `ayar.kurum` ile.
  - Layout `policy-layout.html` karşılığı: `noindex, follow`, başlık `"<baslik> — <ayar.ad>"`, `Son güncelleme: 30.11.2026`, üst "← Ana sayfaya dön", alt dört politika linki ve footer uyarısı. Sayfa `?gomulu=1` ile açılınca (modal içi) başlık ve alt bilgi gizlenir — eski `kvkk-framed` davranışı.
  - `KvkkPencere` (`'use client'`) `kvkk.js`'in karşılığı: `a[data-kvkk-modal]` tıklamalarını `<dialog>`+`<iframe src="<href>?gomulu=1">` ile açar; `localStorage` `kvkk-bilgi-v1` yoksa bilgi kutusunu gösterir ("Anladım"). `Kabuk` bunu çizer; footer politika linklerine ve formdaki linklere `data-kvkk-modal="<başlık>"` eklenir.
  - Form: eski yayın düzeni (`build_sites.py` `kvkk_page`): birinci kutu "KVKK Aydınlatma Metni'ni okudum ve anladım.", ikinci kutu `kvkk-riza` "Paylaştığım sağlık bilgilerimin ön değerlendirme amacıyla işlenmesine Açık Rıza Metni kapsamında açık rıza veriyorum."; ikisi de zorunlu; `form_talep.kvkkOnay` ikisi birden true ise true. `Betikler` gönderime `riza` ekler.
- [ ] **Step 4:** `npm test` temiz; dev sunucuda dört sayfa iki sitede açılır, footer KVKK linki modalda açılır, pencere "Anladım" sonrası yeniden yüklemede çıkmaz; formda iki kutu.
- [ ] **Step 5: Commit** `feat: KVKK sayfaları, bilgi penceresi ve açık rıza`

---

### Task 6: Site başına bakım modu

**Files:**
- Create: `web/src/lib/bakim.ts`
- Modify: `web/src/proxy.ts`, `web/src/app/bakim/page.tsx`
- Test: `web/test/bakim.test.ts`, `web/test/proxy.test.ts`

**Interfaces:**
- Consumes: `site_ayar.veri.bakim`.
- Produces: `bakimdaMi(site: SiteKey): Promise<boolean>` — kayıt yoksa `true`; sonuç süreç içinde 30 sn önbellekli (`// ponytail:` yorumu: üç ayrı yüklemede en geç 30 sn gecikme). `bakimMuaf(yol: string): boolean` — `/kvkk`, `/acik-riza`, `/gizlilik`, `/cerez-politikasi`, `/panel` ve altı, `/bakim`, `/robots.txt` muaf.

- [ ] **Step 1: Test yaz.** `bakim.test.ts`: kayıt yok → true; `bakim:false` → false; `bakim:true` → true (önbellek testte sıfırlanabilir: `bakimOnbellekTemizle()` yalnız test için dışa açılır); `bakimMuaf` tablosu: `/kvkk` true, `/panel/giris` true, `/panelx` false, `/` false, `/tedaviler/x` false, `/api/talep` false. `proxy.test.ts` (`proxy()` doğrudan `NextRequest` ile): bakımdaki site `/` → 503 ve gövde bakım sayfası; `/kvkk` → 503 değil; istemcinin gönderdiği `x-site: betul` jehat host'unda ezilir (iletilen istek başlığında `jehat`) — devredilen sahteleme testi.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3: Uygula.** Proxy Node çalışma zamanında `bakimdaMi` çağırır (Next 16 proxy Node'da çalışır; çalışmıyorsa `export const config.runtime` belgelere göre ayarlanır). Bakımdaysa ve yol muaf değilse `/bakim`'e yeniden yazar ve **503** döner. `NextResponse.rewrite` durum kodunu taşımıyorsa yanıt `new NextResponse(gövde, { status: 503, headers: { "Retry-After": "3600" } })` olarak verilir — hangisinin çalıştığı testle kanıtlanır. Plan 1'deki "scarlet ve `/` ise yeniden yaz" satırı kaldırılır; Scarlet'in `site_ayar` kaydı olmadığı için bakım devam eder (Plan 3 kaydı `bakim:true` ile tohumlar). `/bakim` sayfası Scarlet'te bugünkü içerik; doktor sitelerinde aynı düzende `ayar.ad`, "Sitemiz kısa bir bakımda", telefon ve randevu linki; `robots: noindex`.
- [ ] **Step 4:** `npm test` temiz; dev DB'de Betül `bakim` true yapılır → `betul.localhost:3000/` 503 bakım, `/kvkk` açık, `/panel/giris` açık; sonra false'a geri alınır.
- [ ] **Step 5: Commit** `feat: site başına bakım modu`

---

### Task 7: Güvenlik başlıkları, eski adres yönlendirmeleri, sitemap, robots, 404

**Files:**
- Modify: `web/next.config.ts`
- Create: `web/src/app/sitemap.ts`, `web/src/app/robots.ts`, `web/src/app/not-found.tsx`
- Test: `web/test/yonlendirme.test.ts`, `web/test/sitemap.test.ts`

**Interfaces:**
- Consumes: `siteDomain` (Task 3), `bakimdaMi` (Task 6), tedavi listesi (`detayYayinda`).
- Produces: `next.config.ts` `headers()` ve `redirects()`; `sitemapGirdileri(site: SiteKey): Promise<{ url: string; lastModified?: Date }[]>` (`app/sitemap.ts` içinde dışa açık, test bunu çağırır).

- [ ] **Step 1: Test yaz.** `yonlendirme.test.ts`: `(await nextConfig.redirects())` listesi üzerinden eşleşme yardımcı fonksiyonuyla: `/burun-estetigi.html` → `/tedaviler/burun-estetigi` kalıcı; `/hakkimda.html`, `/doktor-jehat-kizilkan.html`, `/doktor-betul-kizilkan.html` → `/hakkimda`; `/kvkk.html` → `/kvkk`, `/acik-riza.html`, `/gizlilik.html`, `/cerez-politikasi.html` karşılıkları; `/index.html` → `/`; `/hakkimizda.html` → `/hakkimizda`; özel kurallar genel `/:slug.html` kuralından önce. `headers()`: tüm yollarda `Content-Security-Policy` (htaccess'teki değer; `script-src` ve `style-src` `https://cdn.jsdelivr.net` içerir; geliştirmede `script-src`'ye `'unsafe-eval'` eklenir), `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`; `Strict-Transport-Security` yalnız üretimde; `poweredByHeader: false`. `sitemap.test.ts`: Jehat girdileri `https://opdrjehatkizilkan.com/`, `/hakkimda` ve 49 `/tedaviler/*`; `detayYayinda=false` yapılan tedavi listede yok; politika sayfaları yok.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3: Uygula.** `robots.ts`: bakımdaki sitede `Disallow: /`; diğerlerinde `Disallow: /panel` ve `Sitemap: https://<alan adı>/sitemap.xml`. `not-found.tsx`: sade, satır içi stilli "Sayfa bulunamadı" + `/`'a dönüş linki, `lang` kökten; `getSiteKey` çağırmaz.
- [ ] **Step 4:** `npm test`, `tsc`, `eslint`, `npm run build` (geçerli `DATABASE_URL` ile) temiz; dev sunucuda `curl -I jehat.localhost:3000/burun-estetigi.html` → 308 `/tedaviler/burun-estetigi`; `curl -I` ana sayfada CSP başlığı; tarayıcıda iki ana sayfa, bir detay, Hakkımda ve KVKK sayfasında konsolda CSP ihlali yok (telefon alanı yükleniyor).
- [ ] **Step 5: Commit** `feat: güvenlik başlıkları, yönlendirmeler, sitemap ve robots`

---

## Plan sonu

- `docs/superpowers/plans/2026-11-30-nextjs-temel-ertelenenler.md`: "Plan 2" bölümü kapandı olarak işaretlenir; Plan 4'e eklenenler: Hakkımda `bio` temizleme, tedavi "son güncelleme" tarihi alanı, `METIN` sabitinin kalan alanları.
- Elle: iki doktorun tüm yeni sayfaları eski sürümle masaüstü ve telefonda yan yana karşılaştırılır.
