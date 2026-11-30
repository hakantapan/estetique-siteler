import { execFileSync } from "node:child_process";
import * as cheerio from "cheerio";
import { and, asc, eq, sql } from "drizzle-orm";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import Onizleme, { metadata as onizlemeMeta } from "@/app/panel/(korumali)/[site]/onizleme/tedavi/[id]/page";
import { kategoriKaydet, kategoriSil, tedaviKaydet, tedaviSil } from "@/app/panel/(korumali)/[site]/tedaviler/actions";
import TedaviListesi from "@/app/panel/(korumali)/[site]/tedaviler/page";
import { Uzmanlik } from "@/components/doktor/Uzmanlik";
import { getDoktorSayfa, getTedaviDetay } from "@/data/doktor";
import { db } from "@/db";
import { kullanici, kullaniciSite, tedavi, tedaviKategori } from "@/db/schema";
import { hashPassword } from "@/lib/auth/password";
import { createSession } from "@/lib/auth/session";
import { siraKaydet } from "@/lib/panel/sira";
import { seedDetay, seedSite } from "../scripts/seed";

const ortam = vi.hoisted(() => ({ cerez: undefined as string | undefined }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => (ortam.cerez ? { value: ortam.cerez } : undefined) }),
  headers: async () => new Headers({ "x-site": "jehat" }),
}));
vi.mock("next/cache", () => ({ unstable_cache: (f: unknown) => f, revalidateTag: vi.fn() }));
// liste sayfasındaki istemci bileşenleri (SilDugmesi) router ister; sunucuda çizim için sahte
vi.mock("next/navigation", async (o) => ({ ...(await o<typeof import("next/navigation")>()), useRouter: () => ({ refresh() {}, push() {} }) }));
const { revalidateTag } = await import("next/cache");

const NOT_FOUND = "NEXT_HTTP_ERROR_FALLBACK;404";
const hata = async (f: () => Promise<unknown>) => {
  try {
    await f();
  } catch (e) {
    return (e as { digest?: string }).digest ?? String(e);
  }
  return "geçti";
};

async function girisYap(rol: "yonetici" | "editor", siteler: ("jehat" | "betul")[] = []) {
  const [r] = await db.insert(kullanici).values({ eposta: `${rol}-${siteler.join("-")}@b.com`, parolaHash: await hashPassword("x"), rol }).$returningId();
  for (const site of siteler) await db.insert(kullaniciSite).values({ kullaniciId: r.id, site });
  ortam.cerez = await createSession(r.id);
}

const kategoriId = async (site: "jehat" | "betul", ad: string) =>
  (await db.select({ id: tedaviKategori.id }).from(tedaviKategori).where(and(eq(tedaviKategori.site, site), eq(tedaviKategori.ad, ad))))[0].id;
const tedaviBul = async (site: "jehat" | "betul", slug: string) =>
  (await db.select().from(tedavi).where(and(eq(tedavi.site, site), eq(tedavi.slug, slug))))[0];

/** Tedavi formunun göndereceği alanlar (alan adları TedaviFormu ile aynı). */
function form(alanlar: Record<string, string | string[]>): FormData {
  const f = new FormData();
  for (const [k, v] of Object.entries(alanlar)) for (const x of [v].flat()) f.append(k, x);
  return f;
}

const seed = async () => {
  await seedSite("jehat", "../jehat-kizilkan/index.html");
  await seedDetay("jehat", ["jehat-vucut", "jehat-yuz-rekonstruktif", "jehat-meme-medikal"].map((f) => `../scripts/hizmetler/${f}.json`));
  await seedSite("betul", "../betul-kizilkan/index.html");
};
beforeAll(seed);

let vucut: number;
beforeEach(async () => {
  for (const t of ["oturum", "kullanici_site", "giris_deneme", "kullanici"]) await db.execute(sql.raw(`delete from ${t}`));
  ortam.cerez = undefined;
  vi.mocked(revalidateTag).mockClear();
  vucut = await kategoriId("jehat", "Vücut Estetiği");
});

describe("tedavi kaydı", () => {
  beforeEach(async () => {
    await db.delete(tedavi).where(and(eq(tedavi.site, "jehat"), sql`${tedavi.slug} in ('gogus-diklestirme', 'deneme-tedavi', 'deneme-2')`));
  });

  test("yeni tedavi listede ve (detay yayındaysa) /tedaviler/<slug> verisinde; siteyi tazeler", async () => {
    await girisYap("yonetici");
    const r = await tedaviKaydet(
      "jehat",
      null,
      form({
        ad: "Deneme Tedavi",
        slug: "",
        kategoriId: String(vucut),
        yayinda: "on",
        oneCikar: "on",
        oneCikarSira: "9",
        kisaAciklama: "Kısa",
        kapak: "/uploads/jehat/2026/11/abc.webp",
        seoBaslik: "",
        seoAciklama: "",
        detayYayinda: "on",
        "detay.baslik": "Deneme Tedavi (Rehber)",
        "detay.ozet": "Özet metni",
        "detay.kisaca.0.etiket": "Süre",
        "detay.kisaca.0.deger": "1 saat",
        "detay.kisaca.3.etiket": "",
        "detay.kisaca.3.deger": "", // boş satır atlanır
        "detay.hakkinda.0": "Birinci paragraf",
        "detay.hakkinda.2": "İkinci paragraf",
        "detay.uygunluk.giris": "",
        "detay.surec.0.baslik": "Muayene",
        "detay.surec.0.metin": "İlk adım",
        "detay.sss.0.soru": "Acır mı?",
        "detay.sss.0.cevap": "<b>Hayır</b>",
        "detay.guncelleme": "2026-12-05",
      }),
    );
    expect(r).toMatchObject({ ok: true });
    expect(revalidateTag).toHaveBeenCalledWith("site:jehat", { expire: 0 });

    const k = await tedaviBul("jehat", "deneme-tedavi");
    expect(k).toMatchObject({ ad: "Deneme Tedavi", kategoriId: vucut, yayinda: true, oneCikar: true, oneCikarSira: 9, seoBaslik: null, detayYayinda: true });
    expect(k.detay).toEqual({
      baslik: "Deneme Tedavi (Rehber)",
      ozet: "Özet metni",
      kisaca: [{ etiket: "Süre", deger: "1 saat" }],
      hakkinda: ["Birinci paragraf", "İkinci paragraf"],
      surec: [{ baslik: "Muayene", metin: "İlk adım" }],
      sss: [{ soru: "Acır mı?", cevap: "<b>Hayır</b>" }], // düz metin: olduğu gibi saklanır, sayfada kaçırılarak çizilir
      guncelleme: "2026-12-05",
    });

    const s = await getDoktorSayfa("jehat");
    expect(s.kategoriler.find((x) => x.ad === "Vücut Estetiği")!.tedaviler).toContainEqual({ ad: "Deneme Tedavi", slug: "deneme-tedavi", detay: true });
    expect((await getTedaviDetay("jehat", "deneme-tedavi"))?.tedavi.detay.baslik).toBe("Deneme Tedavi (Rehber)");

    const html = renderToStaticMarkup(await TedaviListesi({ params: Promise.resolve({ site: "jehat" }), searchParams: Promise.resolve({}) }));
    expect(html).toContain("Deneme Tedavi");
    expect(html).toContain(`/panel/jehat/tedaviler/${r.ok && r.id}`);
  });

  test("slug Türkçe karakterli girilirse sadeleşir; boşsa addan üretilir", async () => {
    await girisYap("yonetici");
    expect(await tedaviKaydet("jehat", null, form({ ad: "X", slug: "Göğüs Dikleştirme", kategoriId: String(vucut) }))).toMatchObject({ ok: true });
    expect(await tedaviBul("jehat", "gogus-diklestirme")).toBeTruthy();
  });

  test("aynı slug sitede varsa hata; başka sitede aynı slug serbest; kendi slug'ıyla güncelleme serbest", async () => {
    await girisYap("yonetici");
    expect(await tedaviKaydet("jehat", null, form({ ad: "Liposuction 2", slug: "liposuction", kategoriId: String(vucut) }))).toEqual({
      ok: false,
      hatalar: { slug: "Bu adres bu sitede zaten kullanılıyor." },
    });
    const lipo = await tedaviBul("jehat", "liposuction");
    const r = await tedaviKaydet("jehat", lipo.id, form({ ad: "Liposuction", slug: "liposuction", kategoriId: String(vucut), yayinda: "on" }));
    expect(r).toEqual({ ok: true, id: lipo.id });
    expect(await tedaviBul("jehat", "liposuction")).toMatchObject({ detayYayinda: false, detay: {} }); // formdan gelmeyen detay boşaldı
    await seed(); // liposuction detayı geri
  });

  test("sütuna sığmayan metin (ER_DATA_TOO_LONG) form hatası olur, fırlatmaz; günlüğe metin yazılmaz", async () => {
    await girisYap("yonetici");
    const konsol = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const r = await tedaviKaydet("jehat", null, form({ ad: "Deneme Tedavi", kategoriId: String(vucut), kisaAciklama: "ş".repeat(40_000) }));
      expect(r).toEqual({ ok: false, hatalar: { form: "Metin çok uzun." } });
      expect(konsol).not.toHaveBeenCalled();
    } finally {
      konsol.mockRestore();
    }
    expect(await tedaviBul("jehat", "deneme-tedavi")).toBeUndefined();
  });

  test("detay yayında ama başlık ya da paragraf yoksa hata; kayıt değişmez", async () => {
    await girisYap("yonetici");
    const temel = { ad: "Deneme 2", kategoriId: String(vucut), detayYayinda: "on" };
    const beklenen = { ok: false, hatalar: { detayYayinda: "Detay sayfası için başlık ve en az bir paragraf gerekli." } };
    expect(await tedaviKaydet("jehat", null, form({ ...temel, "detay.baslik": "B", "detay.hakkinda.0": "  " }))).toEqual(beklenen);
    expect(await tedaviKaydet("jehat", null, form({ ...temel, "detay.baslik": " ", "detay.hakkinda.0": "P" }))).toEqual(beklenen);
    expect(await tedaviBul("jehat", "deneme-2")).toBeUndefined();
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  test("diğer doğrulamalar: ad, kategori (başka sitenin kategorisi), kapak bağlantısı, tarih", async () => {
    await girisYap("yonetici");
    const betulKat = await kategoriId("betul", (await db.select().from(tedaviKategori).where(eq(tedaviKategori.site, "betul")))[0].ad);
    const r = await tedaviKaydet("jehat", null, form({ ad: "", kategoriId: String(betulKat), kapak: "javascript:alert(1)", "detay.guncelleme": "2026-13-45" }));
    expect(r).toEqual({
      ok: false,
      hatalar: {
        ad: "Bu alan boş bırakılamaz.",
        slug: "Geçerli bir adres girin.",
        kategoriId: "Bir kategori seçin.",
        kapak: "Geçerli bir bağlantı girin (https://…).",
        "detay.guncelleme": "Geçerli bir tarih girin.",
      },
    });
  });

  test("yetki: oturumsuz → giriş; betul editörü jehat'e yazamaz; başka sitenin tedavisi güncellenmez", async () => {
    expect(await hata(() => tedaviKaydet("jehat", null, form({ ad: "Deneme 2", kategoriId: String(vucut) })))).toMatch(/^NEXT_REDIRECT;.*;\/panel\/giris;/);
    await girisYap("editor", ["betul"]);
    expect(await hata(() => tedaviKaydet("jehat", null, form({ ad: "Deneme 2", kategoriId: String(vucut) })))).toBe(NOT_FOUND);
    const lipo = await tedaviBul("jehat", "liposuction");
    const betulKat = (await db.select().from(tedaviKategori).where(eq(tedaviKategori.site, "betul")))[0].id;
    expect(await tedaviKaydet("betul", lipo.id, form({ ad: "Ele geçirildi", kategoriId: String(betulKat) }))).toEqual({
      ok: false,
      hatalar: { form: "Tedavi bulunamadı." },
    });
    expect((await tedaviBul("jehat", "liposuction")).ad).toBe("Liposuction");
    expect(await tedaviBul("jehat", "deneme-2")).toBeUndefined();
  });
});

describe("silme", () => {
  test("tedavi silme: kayıt yok, site tazelenir; başka sitenin editörü ve başka site parametresi silemez", async () => {
    const prp = await tedaviBul("jehat", "prp");
    await girisYap("editor", ["betul"]);
    expect(await hata(() => tedaviSil("jehat", prp.id))).toBe(NOT_FOUND);
    expect(await tedaviSil("betul", prp.id)).toEqual({ ok: false, hata: "Tedavi bulunamadı." });
    expect(await tedaviBul("jehat", "prp")).toBeTruthy();
    expect(revalidateTag).not.toHaveBeenCalled();

    await girisYap("yonetici");
    expect(await tedaviSil("jehat", prp.id)).toEqual({ ok: true });
    expect(await tedaviBul("jehat", "prp")).toBeUndefined();
    expect(revalidateTag).toHaveBeenCalledWith("site:jehat", { expire: 0 });
    await seed();
  });

  test("içinde tedavi olan kategori silinmez; boş kategori silinir", async () => {
    await girisYap("yonetici");
    expect(await kategoriSil("jehat", vucut)).toEqual({ ok: false, hata: "Önce bu kategorideki tedavileri taşıyın ya da silin." });
    expect(await kategoriId("jehat", "Vücut Estetiği")).toBe(vucut);

    const r = await kategoriKaydet("jehat", null, form({ ad: "Boş Kategori", aciklama: "", renk: "acik", birim: "" }));
    if (!r.ok) throw new Error(JSON.stringify(r));
    expect((await db.select().from(tedaviKategori).where(eq(tedaviKategori.id, r.id)))[0]).toMatchObject({
      site: "jehat",
      ad: "Boş Kategori",
      aciklama: null,
      renk: "acik",
      genis: false,
      birim: null,
    });
    expect(await kategoriSil("betul", r.id)).toEqual({ ok: false, hata: "Kategori bulunamadı." });
    expect(await kategoriSil("jehat", r.id)).toEqual({ ok: true });
    expect(await db.select().from(tedaviKategori).where(eq(tedaviKategori.id, r.id))).toEqual([]);
  });

  test("kategori doğrulaması: ad zorunlu, renk listeden", async () => {
    await girisYap("yonetici");
    expect(await kategoriKaydet("jehat", null, form({ ad: " ", renk: "mor" }))).toEqual({
      ok: false,
      hatalar: { ad: "Bu alan boş bırakılamaz.", renk: "Bir renk seçin." },
    });
  });
});

describe("siraKaydet", () => {
  const sira = async (site: "jehat" | "betul", kat: number) =>
    (await db.select({ id: tedavi.id }).from(tedavi).where(and(eq(tedavi.site, site), eq(tedavi.kategoriId, kat))).orderBy(asc(tedavi.sira), asc(tedavi.id))).map(
      (x) => x.id,
    );

  test("sıra = dizideki konum; ana sayfa yeni sırayı gösterir; site tazelenir", async () => {
    await girisYap("yonetici");
    const once = await sira("jehat", vucut);
    const ters = [...once].reverse();
    expect(await siraKaydet("jehat", "tedavi", ters)).toEqual({ ok: true });
    expect(await sira("jehat", vucut)).toEqual(ters);
    expect(revalidateTag).toHaveBeenCalledWith("site:jehat", { expire: 0 });
    const s = await getDoktorSayfa("jehat");
    expect(s.kategoriler.find((k) => k.ad === "Vücut Estetiği")!.tedaviler[0].slug).toBe("labioplasti");
    expect(await siraKaydet("jehat", "tedavi", once)).toEqual({ ok: true });
  });

  test("başka sitenin id'si varsa hiçbir şey değişmez", async () => {
    await girisYap("yonetici");
    const once = await sira("jehat", vucut);
    const betulKat = (await db.select().from(tedaviKategori).where(eq(tedaviKategori.site, "betul")))[0].id;
    const yabanci = (await sira("betul", betulKat))[0];
    expect(await siraKaydet("jehat", "tedavi", [...once].reverse().concat(yabanci))).toEqual({ ok: false, hata: "Sıralama kaydedilemedi; sayfayı yenileyin." });
    expect(await sira("jehat", vucut)).toEqual(once);
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  test("kategori sırası; geçersiz tablo ve yinelenen id reddedilir; editör başka siteyi sıralayamaz", async () => {
    await girisYap("yonetici");
    const kat = async () => (await db.select({ id: tedaviKategori.id }).from(tedaviKategori).where(eq(tedaviKategori.site, "jehat")).orderBy(asc(tedaviKategori.sira))).map((x) => x.id);
    const once = await kat();
    expect(await siraKaydet("jehat", "tedavi_kategori", [once[1], once[0], ...once.slice(2)])).toEqual({ ok: true });
    expect((await kat()).slice(0, 2)).toEqual([once[1], once[0]]);
    expect(await siraKaydet("jehat", "tedavi_kategori", once)).toEqual({ ok: true });
    expect(await siraKaydet("jehat", "kullanici" as "tedavi", once)).toMatchObject({ ok: false });
    expect(await siraKaydet("jehat", "tedavi_kategori", [once[0], once[0]])).toMatchObject({ ok: false });
    await girisYap("editor", ["betul"]);
    expect(await hata(() => siraKaydet("jehat", "tedavi_kategori", once))).toBe(NOT_FOUND);
  });
});

describe("kart birimi (0002: tedavi_kategori.birim)", () => {
  const sayaclar = async (site: "jehat" | "betul") =>
    cheerio
      .load(renderToStaticMarkup(Uzmanlik({ s: await getDoktorSayfa(site) })))(".svc .cnt")
      .toArray()
      .map((e) => cheerio.load(e).text());

  test("Jehat Medikal Estetik '08 uygulama', diğerleri 'tedavi'; Betül hepsi 'uygulama'", async () => {
    expect(await sayaclar("jehat")).toEqual(["16 tedavi", "11 tedavi", "09 tedavi", "08 uygulama", "05 tedavi"]);
    expect((await sayaclar("betul")).every((x) => / uygulama$/.test(x))).toBe(true);
  });

  test("kategori birimi panelden değişir; boşsa site varsayılanı", async () => {
    await girisYap("yonetici");
    const medikal = await kategoriId("jehat", "Medikal Estetik");
    const [k] = await db.select().from(tedaviKategori).where(eq(tedaviKategori.id, medikal));
    const gonder = (birim: string) => kategoriKaydet("jehat", medikal, form({ ad: k.ad, aciklama: k.aciklama ?? "", renk: k.renk, genis: k.genis ? "on" : [], birim }));
    expect(await gonder("")).toEqual({ ok: true, id: medikal });
    expect((await sayaclar("jehat"))[3]).toBe("08 tedavi");
    expect(await gonder("uygulama")).toEqual({ ok: true, id: medikal });
    expect(await db.select().from(tedaviKategori).where(eq(tedaviKategori.id, medikal))).toEqual([k]); // geri yazıldı, cizim/sira korundu
  });
});

describe("önizleme", () => {
  const params = (id: number) => ({ params: Promise.resolve({ site: "jehat", id: String(id) }), searchParams: Promise.resolve({}) });

  test("yayında olmayan detayı yalnız oturumla çizer; oturumsuz → giriş; noindex", async () => {
    const lipo = await tedaviBul("jehat", "liposuction");
    await db.update(tedavi).set({ detayYayinda: false, yayinda: false }).where(eq(tedavi.id, lipo.id));
    try {
      expect(await hata(() => Onizleme(params(lipo.id)))).toMatch(/^NEXT_REDIRECT;.*;\/panel\/giris;/);
      await girisYap("editor", ["betul"]);
      expect(await hata(() => Onizleme(params(lipo.id)))).toBe(NOT_FOUND);
      await girisYap("editor", ["jehat"]);
      const html = renderToStaticMarkup(await Onizleme(params(lipo.id)));
      expect(html).toContain(lipo.detay!.baslik!.split(" (")[0]);
      expect(html).toContain("Önizleme");
      expect(await hata(() => Onizleme(params(999999)))).toBe(NOT_FOUND);
    } finally {
      await db.update(tedavi).set({ detayYayinda: true, yayinda: true }).where(eq(tedavi.id, lipo.id));
    }
    expect(onizlemeMeta.robots).toEqual({ index: false, follow: false });
  });

  test("detay.guncelleme sayfada sabit tarih yerine görünür; boşsa sabit", async () => {
    await girisYap("yonetici");
    const lipo = await tedaviBul("jehat", "liposuction");
    expect(renderToStaticMarkup(await Onizleme(params(lipo.id)))).toContain("Son güncelleme: 30 Kasım 2026");
    await db.update(tedavi).set({ detay: { ...lipo.detay, guncelleme: "2027-01-05" } }).where(eq(tedavi.id, lipo.id));
    try {
      const html = renderToStaticMarkup(await Onizleme(params(lipo.id)));
      expect(html).toContain("Son güncelleme: 5 Ocak 2027");
      expect(html).toContain('"lastReviewed":"2027-01-05"');
      for (const bozuk of ["bad", "30.11.2026"]) {
        await db.update(tedavi).set({ detay: { ...lipo.detay, guncelleme: bozuk } }).where(eq(tedavi.id, lipo.id));
        const h = renderToStaticMarkup(await Onizleme(params(lipo.id))); // 500 değil, sabit tarih
        expect(h).toContain("Son güncelleme: 30 Kasım 2026");
        expect(h).toContain('"lastReviewed":"2026-11-30"');
      }
    } finally {
      await db.update(tedavi).set({ detay: lipo.detay }).where(eq(tedavi.id, lipo.id));
    }
  });
});

describe("0002 göçü", () => {
  test("test veritabanına uygulanmış: birim sütunu ve indeksler", async () => {
    const [kolon] = (await db.execute(sql`select column_name as ad, is_nullable as bos, character_maximum_length as uz from information_schema.columns
      where table_schema = database() and table_name = 'tedavi_kategori' and column_name = 'birim'`)) as unknown as [{ ad: string; bos: string; uz: number }[]];
    expect(kolon).toEqual([{ ad: "birim", bos: "YES", uz: 40 }]);
    const [ind] = (await db.execute(sql`select distinct index_name as ad from information_schema.statistics
      where table_schema = database() and index_name in ('form_talep_site_olusturma', 'oturum_bitis', 'tedavi_site_sira') order by ad`)) as unknown as [{ ad: string }[]];
    expect(ind.map((x) => x.ad)).toEqual(["form_talep_site_olusturma", "oturum_bitis", "tedavi_site_sira"]);
  });

  test("0000/0001 göç dosyaları değişmemiş", () => {
    const dosyalar = ["drizzle/0000_baslangic.sql", "drizzle/0001_one_cikar_sira.sql", "drizzle/meta/0000_snapshot.json", "drizzle/meta/0001_snapshot.json"];
    expect(execFileSync("git", ["status", "--porcelain", "--", ...dosyalar], { encoding: "utf8" })).toBe("");
  });
});

test("0003 göçü: birimsiz kalmış Jehat 'Medikal Estetik' kategorisine 'uygulama' yazar; dolu birime dokunmaz", async () => {
  const { readFileSync } = await import("node:fs");
  const sorgu = readFileSync(new URL("../drizzle/0003_medikal_birim.sql", import.meta.url), "utf8");
  const birim = async () => (await db.select({ b: tedaviKategori.birim }).from(tedaviKategori).where(eq(tedaviKategori.id, medikal)))[0].b;
  const medikal = await kategoriId("jehat", "Medikal Estetik");
  await db.update(tedaviKategori).set({ birim: null }).where(eq(tedaviKategori.id, medikal));
  await db.execute(sql.raw(sorgu));
  expect(await birim()).toBe("uygulama");
  await db.update(tedaviKategori).set({ birim: "seans" }).where(eq(tedaviKategori.id, medikal));
  await db.execute(sql.raw(sorgu));
  expect(await birim()).toBe("seans");
  await db.update(tedaviKategori).set({ birim: "uygulama" }).where(eq(tedaviKategori.id, medikal));
});
