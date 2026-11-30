import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as cheerio from "cheerio";
import { and, asc, eq, isNotNull } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { db } from "@/db";
import { ozgecmis, siteAyar, sss, tedavi, tedaviKategori } from "@/db/schema";
import { seedDetay, seedHakkimda, seedSite } from "../scripts/seed";

test("Jehat ve Betül ana sayfalarından tohum; tekrar çalıştırma çift kayıt üretmez", async () => {
  const a = await seedSite("jehat", "../jehat-kizilkan/index.html");
  expect(a).toEqual({ kategori: 5, tedavi: 49, sss: 7, konu: 5, video: 5 }); // SSS: sayfadaki #sss içinde 7 <details>
  const b = await seedSite("jehat", "../jehat-kizilkan/index.html");
  expect(b).toEqual(a);
  expect((await seedSite("betul", "../betul-kizilkan/index.html")).tedavi).toBe(15);

  const [{ veri }] = await db.select().from(siteAyar).where(eq(siteAyar.site, "jehat"));
  expect(veri.telefon).toBe("444 7 799");
  expect(veri.footerUyari).toBe(
    "Sitede yer alan konular bilgilendirme amaçlı olup hekimin kişisel tercihlerini de içermektedir. Muayenenin yerini tutmaz. Reklam amaçlı kullanılamaz.",
  );
  for (const v of [veri.hero.baslik, veri.eposta, veri.kvkk.eposta]) expect(v).toBeTruthy();

  for (const site of ["jehat", "betul"] as const) {
    const [g] = await db.select().from(sss).where(and(eq(sss.site, site), eq(sss.soru, "Bilgilerim ne kadar güvende?")));
    expect(g.cevap).toContain("yalnızca talebinizi yanıtlamak için");
    expect(g.cevap).not.toContain("GDPR");
  }
  expect(veri.oneCikan.map((o) => o.hedef)).toEqual(["/tedaviler/burun-estetigi", "/tedaviler/vucut-sekillendirme", "#hizmetler", "/tedaviler/anne-estetigi"]);

  const kat = await db.select().from(tedaviKategori).where(eq(tedaviKategori.site, "jehat")).orderBy(asc(tedaviKategori.sira));
  expect(kat.map((k) => [k.renk, k.cizim, k.genis])).toEqual([
    ["koyu", "vucut", true], ["bordo", "yuz-profil", false], ["acik", "gogus", false], ["acik", "yuz-igne", false], ["acik", "el", false],
  ]);
  const one = await db.select().from(tedavi).where(and(eq(tedavi.site, "jehat"), eq(tedavi.oneCikar, true)));
  expect(one).toHaveLength(22); // kartlarda görünen 6+5+4+4+3

  // kart sırası: öne çıkanlarda dolu, diğerlerinde null; Jehat Vücut kartı eski sayfadaki sırayla
  const hepsi = await db.select().from(tedavi).where(eq(tedavi.site, "jehat"));
  for (const x of hepsi) expect(x.oneCikarSira === null).toBe(!x.oneCikar);
  expect(
    hepsi.filter((x) => x.kategoriId === kat[0].id && x.oneCikar).sort((a, b) => a.oneCikarSira! - b.oneCikarSira!).map((x) => x.slug),
  ).toEqual(["liposuction", "vaser-liposuction", "karin-germe", "anne-estetigi", "kalca-estetigi-bbl", "360-body-lift"]);

  // footer hizmetleri: slug'lar gerçek tedavi; portre/foto dolu
  for (const site of ["jehat", "betul"] as const) {
    const [{ veri: v }] = await db.select().from(siteAyar).where(eq(siteAyar.site, site));
    const sluglar = new Set((await db.select().from(tedavi).where(eq(tedavi.site, site))).map((x) => x.slug));
    expect(v.footerHizmetler.length).toBeGreaterThan(0);
    for (const h of v.footerHizmetler) if (h.slug) expect(sluglar).toContain(h.slug);
    expect(v.portre).toMatch(new RegExp(`^/img/${site}/.+\\.webp$`));
    expect(v.foto).toMatch(new RegExp(`^/img/${site}/.+\\.webp$`));
  }
  expect(veri.footerHizmetler[0]).toEqual({ slug: "burun-estetigi", etiket: "Rinoplasti", populer: true });
});

// --- tedavi detayı ---

const HIZMETLER = "../scripts/hizmetler";
const DOSYALAR = {
  jehat: ["jehat-vucut.json", "jehat-yuz-rekonstruktif.json", "jehat-meme-medikal.json"].map((f) => `${HIZMETLER}/${f}`),
  betul: [`${HIZMETLER}/betul-mezoterapi.json`],
};
const publicYol = (url: string) => fileURLToPath(new URL(`../public${url}`, import.meta.url));
const detaylar = async (site: "jehat" | "betul") => db.select().from(tedavi).where(and(eq(tedavi.site, site), eq(tedavi.detayYayinda, true)));

describe("seedDetay", () => {
  const gecici = mkdtempSync(path.join(tmpdir(), "seed-detay-"));
  afterAll(() => rmSync(gecici, { recursive: true, force: true }));
  const jsonYaz = (ad: string, veri: unknown) => {
    const yol = path.join(gecici, ad);
    writeFileSync(yol, JSON.stringify(veri));
    return yol;
  };
  const liposuction = () =>
    (JSON.parse(readFileSync(DOSYALAR.jehat[0], "utf8")) as { slug: string; aciklama: string }[]).find((e) => e.slug === "liposuction")!;

  let sayim: Record<"jehat" | "betul", { detay: number; kapak: number }>;
  beforeAll(async () => {
    await seedSite("jehat", "../jehat-kizilkan/index.html");
    await seedSite("betul", "../betul-kizilkan/index.html");
    sayim = { jehat: await seedDetay("jehat", DOSYALAR.jehat), betul: await seedDetay("betul", DOSYALAR.betul) };
  });

  test("Jehat'ın 49, Betül'ün 15 tedavisi detayla yayında; görseli olanlar kapaklı", async () => {
    expect(sayim).toEqual({ jehat: { detay: 49, kapak: 49 }, betul: { detay: 15, kapak: 15 } });
    expect(await detaylar("jehat")).toHaveLength(49);
    expect(await detaylar("betul")).toHaveLength(15);
  });

  test("liposuction: JSON alanları TedaviDetay'a eşlenir", async () => {
    const [t] = await db.select().from(tedavi).where(and(eq(tedavi.site, "jehat"), eq(tedavi.slug, "liposuction")));
    const d = t.detay!;
    expect(d.baslik).toBe("Liposuction (Yağ Aldırma)");
    expect(d.ozet).toBeTruthy();
    expect(d.kisaca![0]).toEqual({ etiket: "Ameliyat süresi", deger: "1–3 saat" });
    expect(d.hakkinda!.length).toBeGreaterThanOrEqual(1);
    expect(d.uygunluk!.giris).toBeTruthy();
    expect(d.uygunluk!.liste.length).toBeGreaterThanOrEqual(1);
    expect(d.surec!.length).toBeGreaterThanOrEqual(1);
    expect(d.surec![0]).toEqual({ baslik: expect.any(String), metin: expect.any(String) });
    expect(d.iyilesme!.length).toBeGreaterThanOrEqual(1);
    expect(d.sss!.length).toBeGreaterThanOrEqual(1);
    expect(d.sss![0]).toEqual({ soru: expect.any(String), cevap: expect.any(String) });
    expect(t.kisaAciklama).toBe(liposuction().aciklama); // meta description
    expect(t.detayYayinda).toBe(true);
    expect(t.ad).toBe("Liposuction"); // ad/kategori ana sayfa menüsünden; JSON'dan yazılmaz
  });

  test("kapak /img/<site>/tedavi/<slug>.webp ve dosya public/ altında", async () => {
    const [t] = await db.select().from(tedavi).where(and(eq(tedavi.site, "jehat"), eq(tedavi.slug, "liposuction")));
    expect(t.kapak).toBe("/img/jehat/tedavi/liposuction.webp");
    for (const site of ["jehat", "betul"] as const) {
      for (const x of await detaylar(site)) {
        expect(x.kapak).toBe(`/img/${site}/tedavi/${x.slug}.webp`);
        expect(existsSync(publicYol(x.kapak!)), x.kapak!).toBe(true);
      }
    }
  });

  test("tekrar çalıştırma aynı sonucu verir", async () => {
    expect(await seedDetay("betul", DOSYALAR.betul)).toEqual({ detay: 15, kapak: 15 });
    expect(await detaylar("betul")).toHaveLength(15);
  });

  test("kaynak görseli olmayan tedavi detayla yayına girer, kapağı boş kalır", async () => {
    const [k] = await db.select().from(tedaviKategori).where(eq(tedaviKategori.site, "jehat"));
    await db.insert(tedavi).values({ site: "jehat", kategoriId: k.id, ad: "Görselsiz", slug: "gorselsiz-test", sira: 999 });
    const dosya = jsonYaz("gorselsiz.json", [{ ...liposuction(), slug: "gorselsiz-test" }]);
    expect(await seedDetay("jehat", [dosya])).toEqual({ detay: 1, kapak: 0 });
    const [t] = await db.select().from(tedavi).where(and(eq(tedavi.site, "jehat"), eq(tedavi.slug, "gorselsiz-test")));
    expect(t.detayYayinda).toBe(true);
    expect(t.kapak).toBeNull();
    await db.delete(tedavi).where(eq(tedavi.id, t.id));
  });

  test("kaynak klasör yoksa (temiz checkout) public/ altındaki görsel yine kapak olur", async () => {
    await seedSite("betul", "../betul-kizilkan/index.html"); // kapaklar sıfırlanır
    expect((await db.select().from(tedavi).where(and(eq(tedavi.site, "betul"), isNotNull(tedavi.kapak)))).length).toBe(0);
    const yok = path.join(gecici, "kaynak-yok"); // var olmayan klasör
    expect(await seedDetay("betul", DOSYALAR.betul, yok)).toEqual({ detay: 15, kapak: 15 });
    for (const x of await detaylar("betul")) expect(x.kapak).toBe(`/img/betul/tedavi/${x.slug}.webp`);
  });

  test("veritabanında olmayan slug tohumu durdurur; hiçbir şey yazılmaz", async () => {
    await seedSite("jehat", "../jehat-kizilkan/index.html"); // detaylar sıfırlanır
    const dosya = jsonYaz("yok.json", [liposuction(), { ...liposuction(), slug: "veritabaninda-yok" }]);
    await expect(seedDetay("jehat", [dosya])).rejects.toThrow(/veritabaninda-yok/);
    expect(await detaylar("jehat")).toHaveLength(0);
  });

  test("seedSite boş SSS, konu, video listesi ve tedavisiz kategoriyle hata vermez", async () => {
    const $ = cheerio.load(readFileSync("../jehat-kizilkan/index.html", "utf8"));
    $("#sss .acc details, #konular .tcard, #instagram .vcard").remove();
    $(".mm-panel .mm-col").last().find("ul a").remove(); // son kategori menüde boş
    const bos = path.join(gecici, "bos.html");
    writeFileSync(bos, $.html());
    const sayim = await seedSite("jehat", bos);
    expect(sayim).toMatchObject({ kategori: 5, sss: 0, konu: 0, video: 0 });
    expect(sayim.tedavi).toBeLessThan(49);
  });
});

// --- Hakkımda sayfası ---

describe("seedHakkimda", () => {
  beforeAll(async () => {
    for (const site of ["jehat", "betul"] as const) {
      await seedSite(site, `../${site}-kizilkan/index.html`);
      await seedHakkimda(site, `../doktor-${site}-kizilkan.html`);
    }
  });
  const sayfa = async (site: "jehat" | "betul") => (await db.select().from(ozgecmis).where(eq(ozgecmis.site, site)))[0].veri.sayfa!;

  test("Jehat: 7 deneyim, sertifika/yayın yok, Uzmanlık Alanları", async () => {
    const h = await sayfa("jehat");
    expect(h.deneyim).toHaveLength(7);
    expect(h.deneyim[0]).toEqual({ rol: "Plastik Cerrahi Uzmanı", yer: "Central Hospital Kozyatağı · Kadıköy, İstanbul", yil: "Günümüz", guncel: true });
    expect(h.deneyim.slice(1).every((d) => !d.guncel)).toBe(true);
    expect(h.sertifikalar).toEqual([]);
    expect(h.yayinlar).toEqual([]);
    expect(h.ilgi.baslik).toBe("Uzmanlık Alanları");
    expect(h.ilgi.liste).toHaveLength(12);
    expect(h.eposta).toBe(false);
    expect(h).toMatchObject({ ust: "Hakkımda · Plastik Cerrahi", baslik: "Op. Dr. Jehat", vurgu: "Kızılkan", rozet: "Plastik Cerrahi" });
    expect(h.egitim[0]).toEqual({ baslik: "Dokuz Eylül Üniversitesi — Tıp Fakültesi", alt: "Tıp Doktorluğu · 2013", etiket: "Lisans" });
    expect(h.bilgiler[0]).toEqual({ etiket: "Kurum", deger: "Central Hospital Kozyatağı" });
    expect(h.diller).toEqual(["İngilizce", "Almanca"]);
  });

  test("Betül: 12 sertifika, yayın DOI'si, Mesleki İlgi Alanları, kartta e-posta", async () => {
    const h = await sayfa("betul");
    expect(h.sertifikalar).toHaveLength(12);
    expect(h.sertifikalar[0]).toEqual({ ad: "Dermoskopi Kursu", yil: "2019" });
    expect(h.yayinlar[0].url).toBe("https://doi.org/10.1080/15569527.2024.2442584");
    expect(h.yayinlar[0].kunye).toBe("Cutaneous and Ocular Toxicology · Volume 44, 2025");
    expect(h.ilgi.baslik).toBe("Mesleki İlgi Alanları");
    expect(h.eposta).toBe(true);
  });

  test("bio yalnız <strong> etiketi içerir; ana sayfa özgeçmişi korunur", async () => {
    for (const site of ["jehat", "betul"] as const) {
      const h = await sayfa(site);
      expect(h.bio).toContain("<strong>");
      expect(h.bio.match(/<\/?([a-z]+)/gi)!.every((t) => /^<\/?strong$/i.test(t))).toBe(true);
      const [{ veri }] = await db.select().from(ozgecmis).where(eq(ozgecmis.site, site));
      expect(veri.tanitim).toBeTruthy();
    }
  });
});
