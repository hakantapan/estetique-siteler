// Kullanım (web/ içinden): npm run seed   (üretimde: NODE_ENV=production iken yalnız `npm run seed -- --force`)
// Jehat ve Betül'ün eski statik ana sayfalarını okuyup içeriği veritabanına yazar.
// Ardından scripts/hizmetler/*.json'daki tedavi detaylarını ve görsellerini ekler (seedDetay),
// son olarak kökteki doktor-<doktor>-kizilkan.html Hakkımda sayfasını özgeçmişe yazar (seedHakkimda).
// Her site için tüm içerik tek işlemde silinip yeniden yazılır; tekrar çalıştırmak güvenlidir
// ama panelde o siteye yapılmış içerik değişikliklerini de siler.
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import * as cheerio from "cheerio";
import { and, eq } from "drizzle-orm";
import type { HakkimdaSayfa, OzgecmisVeri, SiteAyar, TedaviDetay } from "@/db/schema";

type DoktorSite = "jehat" | "betul";
export type SeedSayim = { kategori: number; tedavi: number; sss: number; konu: number; video: number };

const KOK = path.join(__dirname, "..", ".."); // repo kökü (eski statik site)
const KLASOR = { jehat: "jehat-kizilkan", betul: "betul-kizilkan" } as const;

// Sayfada olmayan bilgiler: KVKK ve bakım ayarları scripts/build_sites.py'deki SITES tablosundan.
const KVKK: Record<DoktorSite, SiteAyar["kvkk"]> = {
  jehat: {
    sorumlu: "Op. Dr. Jehat Kızılkan",
    adres: "Central Hospital Kozyatağı, Kozyatağı, Kadıköy / İstanbul",
    eposta: "info@opdrjehatkizilkan.com",
  },
  betul: {
    sorumlu: "Uzm. Dr. Betül Kızılkan",
    adres: "Medicana Kadıköy Hastanesi, Kadıköy / İstanbul",
    eposta: "info@dermatologbetulkizilkan.com",
  },
};

// Yayındaki site bu SSS cevabını build_sites.py kvkk_page() içinde düzeltiyor; aynı metin, bağlantı yeni /kvkk rotasına.
const ESKI_KVKK = "Tüm bilgileriniz <strong>KVKK ve GDPR</strong> standartlarında. 3. taraflarla paylaşılmaz.";
const YENI_KVKK =
  "Bilgileriniz <strong>KVKK</strong> kapsamında yalnızca talebinizi yanıtlamak için işlenir ve pazarlama amacıyla üçüncü kişilerle paylaşılmaz. Ayrıntılar <a href=\"/kvkk\">Aydınlatma Metni</a>'nde.";

const RENK = { "svc--dark": "koyu", "svc--accent": "bordo", "svc--light": "acik" } as const;

// Kart sayacında varsayılandan (metin.birim.varsayilan) farklı birim kullanan kategoriler (eski sayfadaki "08 uygulama")
const BIRIM: Partial<Record<DoktorSite, Record<string, string>>> = { jehat: { "Medikal Estetik": "uygulama" } };

/** Kart çizimleri sayfaya gömülü; ilk yolun başlangıcı img/cizim/<ad>.svg ile eşlenir (Betül'ün vücut kartı aynı çizimi kırpar). */
function cizimAdlari(): Map<string, string> {
  const dir = path.join(KOK, "img", "cizim");
  const m = new Map<string, string>();
  for (const f of readdirSync(dir).filter((f) => f.endsWith(".svg"))) {
    const d = /\sd="(M\d+ \d+L\d+ \d+)/.exec(readFileSync(path.join(dir, f), "utf8"))?.[1];
    if (d) m.set(d, f.slice(0, -4));
  }
  return m;
}

const metin = (s: string) => s.replace(/\s+/g, " ").trim();
const slugHref = (href: string) => /^([\w-]+)\.html$/.exec(href)?.[1]; // eski adres korunur: burun-estetigi.html -> burun-estetigi

export async function seedSite(site: DoktorSite, htmlPath: string): Promise<SeedSayim> {
  const { db } = await import("@/db"); // CLI'de .env yüklendikten sonra bağlansın
  const s = await import("@/db/schema");
  const { METIN } = await import("@/data/doktor"); // sayfada olmayan metinler panelde düzenlenebilsin diye tohumdan kayda yazılır
  const $ = cheerio.load(readFileSync(htmlPath, "utf8"));
  const resim = (src: string) => `/img/${site}/${src.replace(/^img\//, "")}`;
  const cizimler = cizimAdlari();

  // --- kategori + tedavi: tam liste İşlemler menüsünden, renk/çizim/öne çıkanlar ana sayfa kartlarından
  const kartlar = new Map(
    $("#hizmetler article.svc")
      .toArray()
      .map((e) => [metin($(e).find("h3").text()), $(e)] as const),
  );
  const kategoriler = $(".mm-panel .mm-col")
    .toArray()
    .map((col) => {
      const ad = metin($(col).find(".mm-h").text());
      const kart = kartlar.get(ad);
      if (!kart) throw new Error(`${site}: "${ad}" için ana sayfa kartı yok`);
      const sinif = Object.keys(RENK).find((c) => kart.hasClass(c)) as keyof typeof RENK | undefined;
      if (!sinif) throw new Error(`${site}: "${ad}" kartının renk sınıfı yok`);
      const yol = /^M\d+ \d+L\d+ \d+/.exec(kart.find("svg.art path[fill-rule=evenodd]").first().attr("d") ?? "")?.[0];
      const kartta = kart.find("li:not(.more) a").toArray().map((a) => $(a).attr("href")); // kart sırası menüden farklı olabilir
      return {
        ad,
        aciklama: metin(kart.find("p.desc").text()) || null,
        renk: RENK[sinif],
        cizim: (yol && cizimler.get(yol)) ?? null,
        genis: kart.hasClass("svc--big") || kart.hasClass("svc--wide"),
        birim: BIRIM[site]?.[ad] ?? null,
        tedaviler: $(col)
          .find("ul a")
          .toArray()
          .map((a) => {
            const href = $(a).attr("href") ?? "";
            const slug = slugHref(href);
            if (!slug) throw new Error(`${site}: beklenmeyen menü bağlantısı ${href}`);
            const sira = kartta.indexOf(href);
            return { ad: metin($(a).text()), slug, oneCikar: sira >= 0, oneCikarSira: sira >= 0 ? sira : null };
          }),
      };
    });

  const sssler = $("#sss .acc details")
    .toArray()
    .map((d) => ({
      soru: metin($(d).find("summary > span").first().clone().find(".qtag").remove().end().text()),
      cevap: ($(d).find(".answer").html() ?? "").trim().replace(ESKI_KVKK, YENI_KVKK), // <strong> vurguları korunur
    }));
  const konular = $("#konular .tcard")
    .toArray()
    .map((c) => ({ soru: metin($(c).find("h3").text()), cevap: metin($(c).find("p").text()) }));
  const videolar = $("#instagram .vcard")
    .toArray()
    .map((v) => {
      const src = $(v).find("img").attr("src");
      return { url: $(v).attr("href") ?? "", baslik: metin($(v).find(".vcap").text()), kapak: src ? resim(src) : null };
    });

  // --- site ayarları
  const h1 = $("#hero h1");
  const sosyal = (etiket: string) => $(`footer .fsocials a[aria-label="${etiket}"]`).attr("href") ?? "";
  const muayene = ($("footer .fcontact li").filter((_, li) => metin($(li).find(".l").text()) === "Muayene").find(".v").html() ?? "")
    .split(/<br\s*\/?>/i)
    .map((p) => metin(cheerio.load(p).text()));
  const ayar: SiteAyar = {
    ad: metin($(".nav .logo").text()),
    unvan: /—\s*(.+?)\./.exec(metin($("footer .fdesc").text()))?.[1] ?? "",
    telefon: metin($("#iletisim .channel.phone .value").text()),
    whatsapp: "", // sayfada yalnızca "+90 5XX XXX XX XX" yer tutucusu var
    eposta: ($("#iletisim a.channel.email").attr("href") ?? "").replace(/^mailto:/, ""),
    kurum: muayene[0] ?? "",
    adres: muayene.slice(1).join(", "),
    randevuUrl: $(".nav .nav-cta").attr("href") ?? "",
    sosyal: { instagram: sosyal("Instagram"), tiktok: sosyal("TikTok"), youtube: sosyal("YouTube") },
    hero: {
      ust: metin($("#hero .overline").text()),
      baslik: metin(h1.clone().find("em").remove().end().text()),
      vurgu: metin(h1.find("em").text()),
      alt: metin($("#hero p.sub").text()),
      deneyim: { deger: metin($("#hero figcaption strong").text()), etiket: metin($("#hero figcaption span").text()) },
    },
    oneCikan: $("section.feat li a")
      .toArray()
      .map((a) => {
        const href = $(a).attr("href") ?? "";
        const slug = slugHref(href);
        return {
          no: metin($(a).find("i").text()),
          baslik: metin($(a).find("b").text()),
          alt: metin($(a).find("span").text()),
          hedef: slug ? `/tedaviler/${slug}` : href,
        };
      }),
    portre: resim($("#hero .hero-portrait img").attr("src") ?? ""),
    foto: resim($("#hakkimda .ab-photo img").attr("src") ?? ""),
    footerHizmetler: $("footer .fcol")
      .filter((_, c) => metin($(c).find("h4").text()) === "Hizmetler")
      .find("li a")
      .toArray()
      .map((a) => ({
        slug: slugHref($(a).attr("href") ?? "") ?? "", // #hizmetler bağlantısı: boş slug
        etiket: metin($(a).clone().find(".pop").remove().end().text()),
        populer: $(a).find(".pop").length > 0,
      })),
    footerUyari: metin($("footer .fnote").text()),
    kvkk: KVKK[site],
    seo: { baslik: metin($("head title").text()), aciklama: metin($('head meta[name="description"]').attr("content") ?? "") },
    bakim: false, // build_sites.py: doktor sitelerinde maintenance=False
    bildirimEpostalari: [],
    talepSaklamaAy: 12,
    metin: METIN[site],
  };

  // --- özgeçmiş (#hakkimda)
  const zaman = (baslik: string) =>
    $("#hakkimda .ab-tl")
      .filter((_, e) => metin($(e).find("h3").text()) === baslik)
      .find("li")
      .toArray()
      .map((li) => ({ yil: metin($(li).find("b").text()), baslik: metin($(li).find("span").text()), guncel: $(li).hasClass("now") }));
  const ozgecmisVeri: OzgecmisVeri = {
    tanitim: metin($("#hakkimda p.lead").text()),
    egitim: zaman("Eğitim"),
    calisma: zaman("Çalışma hayatı"),
    diller: metin($("#hakkimda .ab-lang").clone().find("b").remove().end().text()).split(" · ").filter(Boolean),
    sertifikalar: [], // ana sayfada yok
  };

  // --- yaz: sil + yeniden ekle, tek işlem
  await db.transaction(async (tx) => {
    for (const t of [s.tedavi, s.tedaviKategori, s.sss, s.konu, s.video, s.siteAyar, s.ozgecmis]) {
      await tx.delete(t).where(eq(t.site, site)); // tedavi önce: kategori FK'si RESTRICT
    }
    for (const [i, k] of kategoriler.entries()) {
      const [{ id }] = await tx
        .insert(s.tedaviKategori)
        .values({ site, ad: k.ad, aciklama: k.aciklama, renk: k.renk, cizim: k.cizim, genis: k.genis, birim: k.birim, sira: i })
        .$returningId();
      // values([]) hata verir; sayfada bölüm ve kategori boşsa tablo boş kalır
      if (k.tedaviler.length) await tx.insert(s.tedavi).values(k.tedaviler.map((t, j) => ({ site, kategoriId: id, ...t, sira: j })));
    }
    if (sssler.length) await tx.insert(s.sss).values(sssler.map((x, i) => ({ site, ...x, sira: i })));
    if (konular.length) await tx.insert(s.konu).values(konular.map((x, i) => ({ site, ...x, sira: i })));
    if (videolar.length) await tx.insert(s.video).values(videolar.map((x, i) => ({ site, ...x, sira: i })));
    await tx.insert(s.siteAyar).values({ site, veri: ayar });
    await tx.insert(s.ozgecmis).values({ site, veri: ozgecmisVeri });
  });

  return {
    kategori: kategoriler.length,
    tedavi: kategoriler.reduce((n, k) => n + k.tedaviler.length, 0),
    sss: sssler.length,
    konu: konular.length,
    video: videolar.length,
  };
}

/** scripts/hizmetler/<doktor>-*.json kaydı. */
type HizmetJson = {
  slug: string;
  baslik: string;
  aciklama: string;
  ozet: string;
  kunye: [string, string][];
  hakkinda: string[];
  uygun_giris: string;
  uygun: string[];
  surec: [string, string][];
  iyilesme: string[];
  sss: [string, string][];
};

/**
 * Tedavi detay içeriğini (scripts/hizmetler/*.json) slug ile eşleşen tedavilere yazar, detayı yayına alar
 * ve kaynak görseli varsa kapak olarak public/img/<site>/tedavi/'ye kopyalar. Kaynak klasör yoksa (temiz
 * checkout'ta eski sitenin img/tedavi'si izlenmiyor) public/ altında zaten duran görsel kapak olur.
 * seedSite'tan sonra çağrılır (seedSite tedavileri silip yeniden eklediği için detay da sıfırlanır).
 * JSON'da olup veritabanında olmayan slug hata verir; tek işlemdir, hata olursa hiçbir tedavi değişmez.
 */
export async function seedDetay(
  site: DoktorSite,
  jsonDosyalari: string[],
  kaynak = path.join(KOK, KLASOR[site], "img", "tedavi"), // testte değiştirilebilir
): Promise<{ detay: number; kapak: number }> {
  const { db } = await import("@/db");
  const { tedavi } = await import("@/db/schema");
  const kayitlar = jsonDosyalari.flatMap((f) => JSON.parse(readFileSync(f, "utf8")) as HizmetJson[]);
  const hedef = path.join(__dirname, "..", "public", "img", site, "tedavi");
  let kapak = 0;

  await db.transaction(async (tx) => {
    const mevcut = new Set((await tx.select({ slug: tedavi.slug }).from(tedavi).where(eq(tedavi.site, site))).map((t) => t.slug));
    const yok = kayitlar.filter((k) => !mevcut.has(k.slug)).map((k) => k.slug);
    if (yok.length) throw new Error(`${site}: veritabanında olmayan tedavi: ${yok.join(", ")}`);
    mkdirSync(hedef, { recursive: true });
    for (const k of kayitlar) {
      const detay: TedaviDetay = {
        baslik: k.baslik,
        ozet: k.ozet,
        kisaca: k.kunye.map(([etiket, deger]) => ({ etiket, deger })),
        hakkinda: k.hakkinda,
        uygunluk: { giris: k.uygun_giris, liste: k.uygun },
        surec: k.surec.map(([baslik, metin]) => ({ baslik, metin })),
        iyilesme: k.iyilesme,
        sss: k.sss.map(([soru, cevap]) => ({ soru, cevap })),
      };
      const dosya = `${k.slug}.webp`;
      if (existsSync(path.join(kaynak, dosya))) copyFileSync(path.join(kaynak, dosya), path.join(hedef, dosya));
      const gorsel = existsSync(path.join(hedef, dosya));
      if (gorsel) kapak++;
      await tx
        .update(tedavi)
        .set({ detay, detayYayinda: true, kisaAciklama: k.aciklama, ...(gorsel && { kapak: `/img/${site}/tedavi/${dosya}` }) })
        .where(and(eq(tedavi.site, site), eq(tedavi.slug, k.slug)));
    }
  });
  return { detay: kayitlar.length, kapak };
}

/**
 * Eski Hakkımda sayfasını (kökteki doktor-<doktor>-kizilkan.html) okuyup özgeçmiş kaydının `sayfa` alanına yazar.
 * seedSite'tan sonra çağrılır (seedSite özgeçmişi silip yeniden yazdığı için bu alan da sıfırlanır).
 */
export async function seedHakkimda(site: DoktorSite, htmlPath: string): Promise<void> {
  const { db } = await import("@/db");
  const { ozgecmis } = await import("@/db/schema");
  const $ = cheerio.load(readFileSync(htmlPath, "utf8"));
  const bolumler = new Map(
    $(".pcontent .psec")
      .toArray()
      .map((e) => [metin($(e).find(".psec-head h2").text()), $(e)] as const),
  );
  const bolum = (ad: string) => bolumler.get(ad) ?? $(); // yoksa boş seçim: liste boş kalır
  const ilgi = [...bolumler.keys()].find((k) => k.endsWith("Alanları"));
  if (!ilgi) throw new Error(`${site}: ilgi alanları bölümü yok`);
  const h1 = $(".page-header h1");
  const sayfa: HakkimdaSayfa = {
    ust: metin($(".page-header .overline").text()),
    baslik: metin(h1.clone().find("em").remove().end().text()),
    vurgu: metin(h1.find("em").text()),
    lead: metin($(".page-header .lead").text()),
    rozet: metin($(".pcard .pbadge").text()),
    rol: metin($(".pcard .prole").text()),
    bilgiler: $(".pcard .pfact")
      .toArray()
      .map((f) => ({ etiket: metin($(f).find(".l").text()), deger: metin($(f).find(".v").text()) })),
    bio: metin(bolum("Özgeçmiş").find("p.bio").html() ?? ""), // <strong> vurguları korunur
    egitim: bolum("Eğitim")
      .find(".erow")
      .toArray()
      .map((r) => ({ baslik: metin($(r).find(".t").text()), alt: metin($(r).find(".s").text()), etiket: metin($(r).find(".etag").text()) })),
    deneyim: bolum("İş Deneyimi")
      .find(".trow")
      .toArray()
      .map((r) => ({
        rol: metin($(r).find(".role").text()),
        yer: metin($(r).find(".place").text()),
        yil: metin($(r).find(".year").text()),
        guncel: $(r).hasClass("current"),
      })),
    ilgi: { baslik: ilgi, liste: bolum(ilgi).find(".irow").toArray().map((r) => metin($(r).text())) },
    sertifikalar: bolum("Sertifikalar & Kurslar")
      .find(".crow")
      .toArray()
      .map((r) => ({ ad: metin($(r).find("span").first().text()), yil: metin($(r).find(".y").text()) })),
    yayinlar: bolum("Yayınlar")
      .find(".pub")
      .toArray()
      .map((p) => ({
        baslik: metin($(p).find(".ptitle").text()).replace(/^"|"$/g, ""), // tırnaklar çizimde eklenir
        kunye: metin($(p).find(".pmeta").clone().find("a").remove().end().text()).replace(/\s*·\s*$/, ""),
        url: $(p).find(".pmeta a").attr("href") ?? "",
      })),
    diller: bolum("Yabancı Diller").find(".langp").toArray().map((l) => metin($(l).text())),
    eposta: $(".pcard .pmail").length > 0,
    seo: { baslik: metin($("head title").text()), aciklama: metin($('head meta[name="description"]').attr("content") ?? "") },
    cta: metin($(".cta-band p").text()),
  };
  if (!/<strong>/.test(sayfa.bio) || /<(?!\/?strong>)/.test(sayfa.bio)) throw new Error(`${site}: bio yalnız <strong> içermeli`);

  const [kayit] = await db.select().from(ozgecmis).where(eq(ozgecmis.site, site));
  if (!kayit) throw new Error(`${site}: özgeçmiş kaydı yok (önce seedSite)`);
  await db.update(ozgecmis).set({ veri: { ...kayit.veri, sayfa } }).where(eq(ozgecmis.site, site));
}

// paket CJS; tsx üst düzey await desteklemez
if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  if (existsSync(".env")) process.loadEnvFile(); // web/.env (yoksa ortamdaki değişkenler); @/db içe aktarılmadan önce
  if (process.env.NODE_ENV === "production" && !process.argv.includes("--force")) {
    console.error("Üretimde tohum betiği panelden yapılan bütün içerik değişikliklerini siler; yine de çalıştırmak için --force verin (npm run seed -- --force).");
    process.exit(1);
  }
  (async () => {
    const hizmetler = path.join(KOK, "scripts", "hizmetler");
    for (const site of ["jehat", "betul"] as const) {
      console.log(site, await seedSite(site, path.join(KOK, KLASOR[site], "index.html")));
      const dosyalar = readdirSync(hizmetler).filter((f) => f.startsWith(`${site}-`) && f.endsWith(".json")).map((f) => path.join(hizmetler, f));
      console.log(site, "detay", await seedDetay(site, dosyalar));
      await seedHakkimda(site, path.join(KOK, `doktor-${KLASOR[site]}.html`));
      console.log(site, "hakkimda", "tamam");
    }
  })().then(
    () => process.exit(0),
    (e) => {
      console.error(e);
      process.exit(1);
    },
  );
}
