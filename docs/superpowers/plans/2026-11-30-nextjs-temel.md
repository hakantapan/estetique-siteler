# Next.js Temel + Doktor Ana Sayfaları — Uygulama Planı (Plan 1/5)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Jehat ve Betül'ün ana sayfaları, içeriği MySQL'den gelen tek bir Next.js uygulamasında bugünkü görünümle çalışır; panel girişi ve iletişim formu kayıt alır.

**Architecture:** `web/` altında tek Next.js (App Router, TypeScript) uygulaması. İstek alan adından site anahtarı (`scarlet|jehat|betul`) çözülür ve başlığa yazılır; sayfalar bu anahtarla veritabanından okur. Mevcut CSS dosya olarak taşınır, HTML bölümleri React bileşenlerine bölünür.

**Tech Stack:** Next.js 16, React 19, TypeScript, Drizzle ORM 0.45 + mysql2, MySQL 8 (yerelde Homebrew `mysqld`), Vitest 5, cheerio (yalnızca tohum betiği).

**Spec:** `docs/superpowers/specs/2026-11-30-nextjs-panel-design.md`

**Bu plan kapsamı:** Tasarımın "Sıra" bölümündeki 1. ve 2. adım + iletişim formu. Sonraki planlar:
- Plan 2: Hakkımda, tedavi detay, KVKK sayfaları, yönlendirmeler, bakım modu, güvenlik başlıkları, sitemap/robots/404.
- Plan 3: Scarlet sayfaları.
- Plan 4: Panel modülleri (ayarlar, tedaviler, SSS/konu/video, hakkımda, form talepleri, medya, kullanıcılar).
- Plan 5: Blog + GitHub + Hostinger yayını.

## Global Constraints

- Node 20+; Next.js App Router; TypeScript `strict`.
- Arayüz metinleri Türkçe.
- Hasta yorumu, puan, değerlendirme rozeti hiçbir bileşende, tabloda ya da tohumda yer almaz.
- Görünüm yeniden tasarlanmaz: CSS bugünkü `jehat-kizilkan/index.html` ve `betul-kizilkan/index.html` içindeki `<style>` bloklarından taşınır.
- Tailwind ve bileşen kütüphanesi eklenmez.
- Parola `node:crypto` `scrypt` ile saklanır; oturum veritabanında, çerez `httpOnly`, `sameSite=lax`, üretimde `secure`.
- Site seçimi: `SITE` ortam değişkeni varsa o, yoksa alan adı.
- Footer uyarısı her sayfada: "Sitede yer alan konular bilgilendirme amaçlı olup hekimin kişisel tercihlerini de içermektedir. Muayenenin yerini tutmaz. Reklam amaçlı kullanılamaz."
- Mevcut HTML dosyaları ve `scripts/` taşıma bitene kadar silinmez.

## Review Focus

1. **Alan adı biçimleri:** `www.` önekli, portlu (`opdrjehatkizilkan.com:443`), büyük harfli ya da bilinmeyen host → doğru siteye çözülür; bilinmeyen host 404 verir, çökmez. (Task 2 testleri)
2. **Türkçe karakterli slug:** "Göğüs Dikleştirme", "İç Bacak Germe" → `gogus-diklestirme`, `ic-bacak-germe`. (Task 5 testi)
3. **Form girdisi:** boş ad, 2000+ karakter mesaj, harf içeren telefon, KVKK onayı yok, dolu gizli alan → Türkçe hata ya da sessiz ret, veritabanına yazılmaz. (Task 7 testleri)
4. **Kaba kuvvet girişi:** aynı e-postayla 15 dakikada 5 hatalı deneme → 6.'sı doğru parolayla bile reddedilir. (Task 4 testi)
5. **Tohumu iki kez çalıştırma:** kayıt sayıları değişmez, çift kayıt oluşmaz. (Task 5 testi)

---

## Dosya yapısı

```
web/
  package.json  next.config.ts  tsconfig.json  vitest.config.ts  drizzle.config.ts  .env.example
  drizzle/                         # üretilen göçler
  public/img/...                   # mevcut img/ ve <doktor>/img/ taşınır
  scripts/create-admin.ts          # ilk yönetici
  scripts/seed.ts                  # mevcut HTML → veritabanı
  src/
    middleware.ts                  # site başlığı + /panel koruması
    lib/site.ts                    # resolveSite, SITE_KEYS, getSiteKey
    lib/slug.ts                    # slugify
    lib/auth/password.ts           # hashPassword, verifyPassword
    lib/auth/session.ts            # createSession, getSessionUser, destroySession
    lib/auth/login.ts              # login (deneme sınırı dahil)
    lib/form.ts                    # validateTalep
    db/schema.ts  db/index.ts
    data/doktor.ts                 # getDoktorSayfa(site)
    app/layout.tsx
    app/page.tsx                   # site anahtarına göre ana sayfa
    app/api/talep/route.ts         # form POST
    app/panel/giris/page.tsx  app/panel/giris/actions.ts  app/panel/page.tsx
    components/doktor/*.tsx        # Hero, OneCikan, Iletisim, Uzmanlik, Hakkimda, Instagram, Konular, Sss, Cta, Footer, Nav, MobilMenu
    styles/doktor.css              # taşınan CSS (iki doktorda ortak)
  test/*.test.ts
```

---

### Task 1: İskelet, git ve test altyapısı

**Files:** Create `web/` (create-next-app), `web/vitest.config.ts`, `web/.env.example`, kökte `.gitignore`.

**Interfaces:** Produces: `npm test` (vitest run), `npm run dev`.

- [ ] **Step 1:** Proje kökünde `git init`; `.gitignore`: `node_modules`, `.next`, `.env*` (`.env.example` hariç), `build/`, `dist/`, `web/uploads/`.
- [ ] **Step 2:** `npx create-next-app@latest web --ts --app --src-dir --no-tailwind --eslint --import-alias "@/*" --use-npm`; `npm i -D vitest`; `package.json` scripts: `"test": "vitest run"`.
- [ ] **Step 3:** `test/smoke.test.ts`: `expect(1 + 1).toBe(2)`. Run: `cd web && npm test` → 1 passed.
- [ ] **Step 4:** `.env.example`: `DATABASE_URL=mysql://root@localhost:3306/estetique`, `SITE=`, `SESSION_SECRET=`, `UPLOAD_DIR=./uploads`, `MEDIA_BASE_URL=/uploads`.
- [ ] **Step 5:** Commit `chore: next.js iskeleti`.

### Task 2: Site çözümleme

**Files:** Create `web/src/lib/site.ts`, `web/src/middleware.ts`, `web/test/site.test.ts`.

**Interfaces:**
- Produces: `type SiteKey = 'scarlet' | 'jehat' | 'betul'`; `SITE_KEYS: readonly SiteKey[]`; `resolveSite(host: string | null, envSite?: string): SiteKey | null`; `getSiteKey(): Promise<SiteKey>` (server bileşenlerinde `headers()`'tan `x-site` okur, yoksa `notFound()`).

- [ ] **Step 1: Failing test**
```ts
expect(resolveSite('opdrjehatkizilkan.com')).toBe('jehat')
expect(resolveSite('WWW.DermatologBetulKizilkan.com:443')).toBe('betul')
expect(resolveSite('scarletklinik.com')).toBe('scarlet')
expect(resolveSite('jehat.localhost:3000')).toBe('jehat')
expect(resolveSite('example.com')).toBeNull()
expect(resolveSite(null)).toBeNull()
expect(resolveSite('example.com', 'betul')).toBe('betul')
expect(resolveSite('x', 'yanlis')).toBeNull()
```
- [ ] **Step 2:** Run `npm test -- site` → FAIL.
- [ ] **Step 3:** Implement: hostu küçült, portu ve `www.` önekini at; alan adı eşlemesi + `<anahtar>.localhost`.
- [ ] **Step 4:** `middleware.ts`: `resolveSite(req.headers.get('host'), process.env.SITE)`; null ise 404; değilse istek başlığına `x-site` yazıp devam. `matcher` statik dosyaları (`_next`, `img`, `uploads`, favicon) hariç tutar.
- [ ] **Step 5:** Run tests → PASS. Commit `feat: alan adından site çözümleme`.

### Task 3: Veritabanı şeması

**Files:** Create `web/src/db/schema.ts`, `web/src/db/index.ts`, `web/drizzle.config.ts`.

**Interfaces:**
- Produces: `db` (drizzle mysql2 istemcisi); tablolar: `siteAyar, tedaviKategori, tedavi, sss, konu, video, ozgecmis, blogYazi, blogKategori, formTalep, medya, kullanici, kullaniciSite, oturum, girisDeneme`.

Alanlar tasarımın "İçerik modeli" tablosundan. Kararlar:
- Her içerik tablosunda `site varchar(16) not null` + `sira int not null default 0`.
- `siteAyar`: `site` birincil anahtar + `veri json not null` (ayar alanları tek JSON; tip `SiteAyar` `schema.ts`'te export edilir: `ad, unvan, telefon, whatsapp, eposta, adres, kurum, randevuUrl, sosyal{instagram,tiktok,youtube}, hero{ust, baslik, vurgu, alt, deneyim{deger, etiket}}, oneCikan[{no, baslik, alt, hedef}], footerUyari, kvkk{sorumlu, adres, eposta}, seo{baslik, aciklama}, bakim, bildirimEpostalari[], talepSaklamaAy`).
- `tedavi`: `(site, slug)` tekil; `detay json` (Kısaca, hakkında, uygunluk, süreç, iyileşme, sss) null olabilir; `detayYayinda bool default false`; `oneCikar bool`; `yayinda bool default true`.
- `tedaviKategori`: `ad, aciklama, renk ('koyu'|'bordo'|'acik'), cizim varchar null, genis bool`.
- `ozgecmis`: `site` birincil anahtar + `veri json` (`tanitim, egitim[{yil,baslik,guncel}], calisma[...], diller[], sertifikalar[]`).
- `formTalep`: `ad, telefon, eposta null, islem null, mesaj null, kvkkOnay bool, okundu bool default false, olusturma timestamp default now`.
- `kullanici`: `eposta` tekil, `parolaHash`, `rol ('yonetici'|'editor')`; `kullaniciSite(kullaniciId, site)`.
- `oturum`: `id varchar(64)` (rastgele, çerez değeri), `kullaniciId`, `bitis timestamp`.
- `girisDeneme`: `eposta, zaman`.

- [ ] **Step 1:** Yerel veritabanı: `mysql -uroot -e "create database estetique character set utf8mb4 collate utf8mb4_turkish_ci"`; `.env` oluştur.
- [ ] **Step 2:** `npm i drizzle-orm mysql2 && npm i -D drizzle-kit tsx`; şemayı yaz.
- [ ] **Step 3:** `npx drizzle-kit generate && npx drizzle-kit migrate` → `drizzle/0000_*.sql` oluşur, `mysql -uroot estetique -e 'show tables'` 15 tabloyu listeler.
- [ ] **Step 4:** Commit `feat: veritabanı şeması`.

### Task 4: Giriş ve panel koruması

**Files:** Create `lib/auth/password.ts`, `lib/auth/session.ts`, `lib/auth/login.ts`, `scripts/create-admin.ts`, `app/panel/giris/page.tsx`, `app/panel/giris/actions.ts`, `app/panel/page.tsx`, `test/auth.test.ts`. Modify `middleware.ts`.

**Interfaces:**
- Consumes: `db`, `kullanici`, `oturum`, `girisDeneme`.
- Produces: `hashPassword(p: string): Promise<string>` (biçim `scrypt$<salt hex>$<hash hex>`); `verifyPassword(p: string, stored: string): Promise<boolean>` (`timingSafeEqual`); `login(eposta: string, parola: string): Promise<{ok: true, oturumId: string} | {ok: false, hata: 'gecersiz' | 'kilitli'}>`; `createSession(kullaniciId: number): Promise<string>` (30 gün); `getSessionUser(): Promise<{id: number, rol: 'yonetici'|'editor', siteler: SiteKey[]} | null>`; `destroySession(): Promise<void>`; `OTURUM_CEREZ = 'oturum'`.

- [ ] **Step 1: Failing tests** (veritabanına karşı; her testten önce ilgili tablolar boşaltılır)
```ts
const h = await hashPassword('Gizli-123')
expect(await verifyPassword('Gizli-123', h)).toBe(true)
expect(await verifyPassword('gizli-123', h)).toBe(false)
expect(h).not.toContain('Gizli-123')
// kullanıcı: a@b.com / Gizli-123
expect((await login('a@b.com','yanlis')).ok).toBe(false)
expect((await login('A@B.com ','Gizli-123')).ok).toBe(true)   // e-posta kırpılır, küçültülür
for (let i = 0; i < 5; i++) await login('a@b.com','yanlis')
expect(await login('a@b.com','Gizli-123')).toEqual({ ok: false, hata: 'kilitli' })  // 15 dk içinde 5 hata
expect((await login('yok@b.com','x')).ok).toBe(false)          // olmayan kullanıcı da aynı yanıt
```
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. Kilit: son 15 dakikadaki `girisDeneme` sayısı ≥ 5. Başarılı girişte o e-postanın denemeleri silinir.
- [ ] **Step 4:** `create-admin.ts`: `npx tsx scripts/create-admin.ts <eposta>`; parolayı terminalden gizli sorar, `rol='yonetici'`, üç siteye atar.
- [ ] **Step 5:** Giriş sayfası (e-posta, parola, "Giriş yap"; hatalar "E-posta ya da parola hatalı." / "Çok fazla deneme. 15 dakika sonra tekrar deneyin."). Başarıda çerez yazılır, `/panel`'e yönlenir. `/panel`: "Hoş geldiniz" + çıkış düğmesi (modüller Plan 4).
- [ ] **Step 6:** `middleware.ts`: `/panel` ( `/panel/giris` hariç) çerez yoksa `/panel/giris`'e yönlendirir; çerezin geçerliliği sayfada `getSessionUser()` ile denetlenir. Panel sayfalarında `robots: noindex`.
- [ ] **Step 7:** Run tests → PASS. Tarayıcıda `jehat.localhost:3000/panel` → girişe yönlenir; yönetici ile giriş → panel. Commit `feat: panel girişi`.

### Task 5: Tohum betiği (Jehat ve Betül)

**Files:** Create `lib/slug.ts`, `scripts/seed.ts`, `test/slug.test.ts`, `test/seed.test.ts`. Taşı: `img/`, `jehat-kizilkan/img/`, `betul-kizilkan/img/` → `web/public/img/` (site alt klasörleriyle).

**Interfaces:**
- Produces: `slugify(s: string): string`; `seedSite(site: 'jehat'|'betul', htmlPath: string): Promise<SeedSayim>` (`{kategori, tedavi, sss, konu, video}` sayıları); CLI `npx tsx scripts/seed.ts`.

- [ ] **Step 1: Failing tests**
```ts
expect(slugify('Göğüs Dikleştirme')).toBe('gogus-diklestirme')
expect(slugify('İç Bacak Germe')).toBe('ic-bacak-germe')
expect(slugify('Botoks & Dolgu')).toBe('botoks-dolgu')
expect(slugify('  Vaser  Liposuction ')).toBe('vaser-liposuction')
const a = await seedSite('jehat', '../jehat-kizilkan/index.html')
expect(a).toEqual({ kategori: 5, tedavi: 49, sss: <sayfadaki SSS sayısı>, konu: 5, video: 5 })
const b = await seedSite('jehat', '../jehat-kizilkan/index.html')
expect(b).toEqual(a)                       // ikinci çalıştırma çift kayıt üretmez
expect((await seedSite('betul','../betul-kizilkan/index.html')).tedavi).toBe(15)
```
SSS sayısını test yazılırken sayfadan sayıp sabit olarak koy.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement: cheerio ile oku; site için tüm kayıtları tek işlemde sil ve yeniden yaz (tekrar çalıştırılabilirlik bundan gelir). Kaynak eşlemesi: İşlemler menüsü → kategori/tedavi (tam liste), ana sayfa kartlarında görünenler → `oneCikar=true`; `#sss` → sss; `#konular` → konu; `#instagram` → video (link, başlık, kapak `img/kapak/...`); hero, öne çıkan 4 tedavi, iletişim, footer, sosyal linkler → `siteAyar`; `#hakkimda` zaman çizelgeleri ve diller → `ozgecmis`. Kategori rengi ve çizimi sayfadaki kart sınıfından.
- [ ] **Step 4:** Run tests → PASS. `npx tsx scripts/seed.ts` iki siteyi doldurur ve sayıları yazar.
- [ ] **Step 5:** Commit `feat: mevcut içerikten tohum`.

### Task 6: Doktor ana sayfası

**Files:** Create `styles/doktor.css`, `components/doktor/*.tsx`, `data/doktor.ts`, `app/layout.tsx`, `app/page.tsx`. Taşı: çizimler (`img/cizim/*.svg` içerikleri) `components/doktor/cizimler.tsx` içinde ada göre eşlenen bileşenler olarak.

**Interfaces:**
- Consumes: `getSiteKey()`, `db`, tablolar.
- Produces: `getDoktorSayfa(site: 'jehat'|'betul'): Promise<DoktorSayfa>` (ayar, kategoriler+tedaviler, sss, konular, videolar, özgeçmiş tek nesnede; `unstable_cache`, etiket `site:<anahtar>`, `revalidate: 60`).

- [ ] **Step 1:** CSS'i iki sayfadan çıkar; ortak kurallar `doktor.css`'e, sayfa farkları (ör. Betül `object-fit:contain`) site sınıfı altında (`.site-betul .hero-portrait img`). Satır içi `<script>`'ler (menü, kaydırıcı okları, SSS akordeon, çizim animasyonu tetikleyicisi, çerez penceresi) `'use client'` bileşenlerine.
- [ ] **Step 2:** Bileşenleri bugünkü HTML'i birebir üretecek şekilde yaz; metin ve linkler yalnızca `DoktorSayfa`'dan gelir, bileşende sabit içerik kalmaz (bölüm başlıkları hariç).
- [ ] **Step 3:** `app/page.tsx`: site `jehat|betul` ise doktor sayfası; `scarlet` için şimdilik bugünkü `index.html`'i `public/scarlet/` altından sunan geçici yönlendirme (Plan 3'te kalkar). `metadata` ayarın `seo` alanından.
- [ ] **Step 4: Eşitlik kontrolü.** `python3 -m http.server 8080` (eski) ve `npm run dev` (yeni) yan yana; 1440 ve 375 genişlikte her iki doktorun tam sayfa ekran görüntüsü. Fark listesi boş olana kadar düzelt. Konsolda hata yok.
- [ ] **Step 5: Akış testi.** `mysql` ile Jehat'ın telefonunu değiştir → 60 saniye içinde sayfada yeni numara; geri al.
- [ ] **Step 6:** Commit `feat: doktor ana sayfaları veritabanından`.

### Task 7: İletişim formu

**Files:** Create `lib/form.ts`, `app/api/talep/route.ts`, `test/form.test.ts`. Modify `components/doktor/Iletisim.tsx` (client: gönder, başarı/hata mesajı).

**Interfaces:**
- Produces: `validateTalep(v: unknown): {ok: true, veri: TalepGirdi} | {ok: false, hatalar: Record<string,string>} | {ok: false, spam: true}`; `POST /api/talep` → 201 `{ok:true}` | 400 `{hatalar}` | 429.

- [ ] **Step 1: Failing tests**
```ts
const iyi = { ad:'Ayşe Yılmaz', telefon:'0532 123 45 67', islem:'Rinoplasti', mesaj:'Bilgi', kvkk:true, web:'' }
expect(validateTalep(iyi).ok).toBe(true)
expect(validateTalep({...iyi, ad:' '})).toMatchObject({ ok:false, hatalar:{ ad:'Adınızı yazın.' } })
expect(validateTalep({...iyi, telefon:'05ab'})).toMatchObject({ ok:false, hatalar:{ telefon:'Geçerli bir telefon numarası yazın.' } })
expect(validateTalep({...iyi, kvkk:false})).toMatchObject({ ok:false, hatalar:{ kvkk:'Devam etmek için KVKK metnini onaylayın.' } })
expect(validateTalep({...iyi, mesaj:'x'.repeat(2001)})).toMatchObject({ ok:false, hatalar:{ mesaj:'Mesaj en fazla 2000 karakter olabilir.' } })
expect(validateTalep({...iyi, web:'http://spam'})).toEqual({ ok:false, spam:true })
```
Telefon: rakam dışı karakterler (`+ ( ) - boşluk`) atıldıktan sonra 10–13 rakam. Ad ≤ 100, işlem ≤ 120 karakter.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. Route: site başlıktan; spam ise 201 döner ama yazmaz; IP başına 10 dakikada 5 talep (bellekte; `// ponytail: süreç başına sayaç, çok süreçte paylaşılan sınır gerekirse girisDeneme benzeri tabloya taşı`), aşılırsa 429 "Çok fazla talep gönderdiniz. Biraz sonra tekrar deneyin.".
- [ ] **Step 4:** Run tests → PASS. Tarayıcıda form gönder → "Talebiniz alındı, en kısa sürede dönüş yapılacak." ve `form_talep`'te kayıt; KVKK işaretsiz → hata metni, kayıt yok.
- [ ] **Step 5:** Commit `feat: iletişim formu kaydı`.

---

## Bu planda olmayanlar (sonraki planlarda)

E-posta bildirimi ve 12 aylık otomatik silme (Plan 4, form talepleri modülüyle), görsel yükleme (Plan 4), bakım modu ve güvenlik başlıkları (Plan 2), Scarlet sayfaları (Plan 3), blog (Plan 5).
