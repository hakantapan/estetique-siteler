import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { and, eq, sql } from "drizzle-orm";
import sharp from "sharp";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { blogKategoriKaydet, blogKategoriSil, blogKaydet, blogSil } from "@/app/panel/(korumali)/[site]/blog/actions";
import BlogListesi from "@/app/panel/(korumali)/[site]/blog/page";
import Onizleme, { metadata as onizlemeMeta } from "@/app/panel/(korumali)/[site]/onizleme/blog/[id]/page";
import { menuOgeleri } from "@/components/panel/Menu";
import { db } from "@/db";
import { blogKategori, blogYazi, kullanici, kullaniciSite, medya } from "@/db/schema";
import { hashPassword } from "@/lib/auth/password";
import { createSession } from "@/lib/auth/session";
import { medyaKaydet, medyaSil } from "@/lib/medya";
import { temizBlogHtml } from "@/lib/panel/temizle";
import { seedSite } from "../scripts/seed";

const ortam = vi.hoisted(() => ({ cerez: undefined as string | undefined }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => (ortam.cerez ? { value: ortam.cerez } : undefined) }),
  headers: async () => new Headers({ "x-site": "jehat" }),
}));
vi.mock("next/cache", () => ({ unstable_cache: (f: unknown) => f, revalidateTag: vi.fn() }));
// liste sayfasındaki istemci bileşenleri (SilDugmesi, KategoriListe) router ister; sunucuda çizim için sahte
vi.mock("next/navigation", async (o) => ({ ...(await o<typeof import("next/navigation")>()), useRouter: () => ({ refresh() {}, push() {}, replace() {} }) }));
const { revalidateTag } = await import("next/cache");

const NOT_FOUND = "NEXT_HTTP_ERROR_FALLBACK;404";
const GIRISE = /^NEXT_REDIRECT;.*;\/panel\/giris;/;
const hata = async (f: () => Promise<unknown>) => {
  try {
    await f();
  } catch (e) {
    return (e as { digest?: string }).digest ?? String(e);
  }
  return "geçti";
};

type Site = "jehat" | "betul";
async function girisYap(rol: "yonetici" | "editor", siteler: Site[] = []) {
  const [r] = await db.insert(kullanici).values({ eposta: `${rol}-${siteler.join("-")}@b.com`, parolaHash: await hashPassword("x"), rol }).$returningId();
  for (const site of siteler) await db.insert(kullaniciSite).values({ kullaniciId: r.id, site });
  ortam.cerez = await createSession(r.id);
}

/** Blog formunun göndereceği alanlar (alan adları BlogFormu ile aynı). */
const form = (alanlar: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(alanlar)) f.set(k, v);
  return f;
};
const temel = { baslik: "Burun estetiği sonrası bakım", govde: "<p>Metin</p>", durum: "taslak" };

const yazilar = (site: Site = "jehat") => db.select().from(blogYazi).where(eq(blogYazi.site, site));
const yaziBul = async (site: Site, slug: string) => (await db.select().from(blogYazi).where(and(eq(blogYazi.site, site), eq(blogYazi.slug, slug))))[0];
const ekle = async (v: Partial<typeof blogYazi.$inferInsert> & { slug: string }) =>
  (await db.insert(blogYazi).values({ site: "jehat", baslik: "Örnek", govde: "<p>x</p>", ...v }).$returningId())[0].id;
const kategoriEkle = async (site: Site, ad: string) => (await db.insert(blogKategori).values({ site, ad, slug: ad.toLowerCase() }).$returningId())[0].id;

let yukleme: string;
beforeAll(async () => {
  yukleme = await mkdtemp(join(tmpdir(), "blog-test-"));
  process.env.UPLOAD_DIR = yukleme;
  delete process.env.MEDIA_BASE_URL;
  await seedSite("jehat", "../jehat-kizilkan/index.html");
  await seedSite("betul", "../betul-kizilkan/index.html");
});
afterAll(async () => {
  for (const t of ["medya", "blog_yazi", "blog_kategori"]) await db.execute(sql.raw(`delete from ${t}`));
  await rm(yukleme, { recursive: true, force: true });
});
beforeEach(async () => {
  for (const t of ["oturum", "kullanici_site", "giris_deneme", "kullanici", "medya", "blog_yazi", "blog_kategori"]) await db.execute(sql.raw(`delete from ${t}`));
  ortam.cerez = undefined;
  vi.mocked(revalidateTag).mockClear();
});

describe("temizBlogHtml", () => {
  test("script/iframe/style/olay niteliği ve geçersiz adresler atılır", () => {
    const img = temizBlogHtml("<img src=x onerror=alert(1)>");
    expect(img).not.toContain("onerror");
    expect(img).not.toContain("src"); // "x" ne http(s) ne de "/" ile başlıyor: göreli adres kabul edilmez
    expect(temizBlogHtml('<a href="javascript:alert(1)">a</a>')).toBe("<a>a</a>");
    expect(temizBlogHtml('<a href="//evil.com">a</a>')).toBe("<a>a</a>");
    expect(temizBlogHtml('<iframe src="https://e.com"></iframe><script>alert(1)</script><p style="color:red" class="x">p</p>')).toBe("<p>p</p>");
  });

  test("Tiptap'ın ürettiği yapı aynen kalır", () => {
    for (const h of [
      "<h2>Başlık</h2>",
      "<h3>Alt</h3>",
      "<p><strong>k</strong> <em>i</em> <u>a</u> <s>ü</s></p>",
      "<ul><li><p>bir</p></li></ul>",
      "<ol><li><p>bir</p></li></ol>",
      "<blockquote><p>alıntı</p></blockquote>",
      '<p><a href="https://example.com/x">bağlantı</a> <a href="/tedaviler/prp">iç</a></p>',
      '<img src="/uploads/jehat/2026/12/a.webp" alt="x" />',
    ]) {
      expect(temizBlogHtml(h)).toBe(h);
    }
    expect(temizBlogHtml('<img src="/uploads/jehat/2026/12/a.webp" alt="x">')).toBe('<img src="/uploads/jehat/2026/12/a.webp" alt="x" />');
  });
});

describe("yetki", () => {
  const dene = async (siteAdi: string) => {
    expect(await hata(() => blogKaydet(siteAdi, null, form(temel)))).toBe(NOT_FOUND);
    expect(await hata(() => blogSil(siteAdi, 1))).toBe(NOT_FOUND);
    expect(await hata(() => blogKategoriKaydet(siteAdi, "Burun"))).toBe(NOT_FOUND);
    expect(await hata(() => blogKategoriSil(siteAdi, 1))).toBe(NOT_FOUND);
  };

  test("oturumsuz → giriş; betul editörü jehat'a, kimse scarlet'e giremez; DB değişmez, site tazelenmez", async () => {
    expect(await hata(() => blogKaydet("jehat", null, form(temel)))).toMatch(GIRISE);
    expect(await hata(() => blogSil("jehat", 1))).toMatch(GIRISE);
    expect(await hata(() => blogKategoriKaydet("jehat", "Burun"))).toMatch(GIRISE);
    expect(await hata(() => blogKategoriSil("jehat", 1))).toMatch(GIRISE);

    await girisYap("editor", ["betul"]);
    await dene("jehat");
    await girisYap("yonetici");
    await dene("scarlet");

    expect(await db.select().from(blogYazi)).toEqual([]);
    expect(await db.select().from(blogKategori)).toEqual([]);
    expect(revalidateTag).not.toHaveBeenCalled();
  });
});

describe("blogKaydet doğrulama", () => {
  beforeEach(() => girisYap("yonetici"));

  test("başlık ve gövde zorunlu; boş Tiptap gövdesi (<p></p>) ve yalnız izinsiz etiket boş sayılır", async () => {
    expect(await blogKaydet("jehat", null, form({ baslik: " ", govde: "", durum: "taslak" }))).toEqual({
      ok: false,
      hatalar: { baslik: "Başlık gerekli.", govde: "Yazı gövdesi boş olamaz." },
    });
    for (const govde of ["<p></p>", "<p><br /></p>", "<script>alert(1)</script>", '<iframe src="https://e.com"></iframe>']) {
      expect(await blogKaydet("jehat", null, form({ ...temel, govde }))).toEqual({ ok: false, hatalar: { govde: "Yazı gövdesi boş olamaz." } });
    }
    expect(await blogKaydet("jehat", null, form({ ...temel, govde: '<img src="/uploads/jehat/a.webp" alt="" />' }))).toMatchObject({ ok: true }); // yalnız görsel de gövdedir
    expect(await yazilar()).toHaveLength(1);
  });

  test("kapak: guvenliUrl'den geçen ama URL olmayan değerler reddedilir (JSON-LD'yi düşürür)", async () => {
    for (const kapak of ["http://", "https://[", "https://"]) {
      expect(await blogKaydet("jehat", null, form({ ...temel, kapak }))).toEqual({ ok: false, hatalar: { kapak: "Geçerli bir adres girin." } });
    }
    expect(await blogKaydet("jehat", null, form({ ...temel, kapak: "https://cdn.example/k.webp" }))).toMatchObject({ ok: true });
    expect(await blogKaydet("jehat", null, form({ ...temel, slug: "b", kapak: "/uploads/jehat/k.webp" }))).toMatchObject({ ok: true });
  });

  test("kapak adresi, slug biçimi, durum ve tarih", async () => {
    expect(await blogKaydet("jehat", null, form({ ...temel, kapak: "javascript:x", slug: "Ab c", durum: "x", yayinTarihi: "2026-02-30T10:00" }))).toEqual({
      ok: false,
      hatalar: {
        kapak: "Geçerli bir adres girin.",
        slug: "Yalnız küçük harf, rakam ve tire.",
        durum: "Durum seçin.",
        yayinTarihi: "Geçerli bir tarih girin.",
      },
    });
    for (const t of ["bozuk", "2026-12-05", "2026-12-05T25:00", "2038-02-01T00:00", "0050-01-01T00:00"]) {
      expect(await blogKaydet("jehat", null, form({ ...temel, yayinTarihi: t }))).toEqual({ ok: false, hatalar: { yayinTarihi: "Geçerli bir tarih girin." } });
    }
    expect(await yazilar()).toEqual([]);
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  test("uzunluk sınırları", async () => {
    const r = await blogKaydet(
      "jehat",
      null,
      form({ ...temel, baslik: "b".repeat(201), slug: "s".repeat(201), ozet: "o".repeat(601), yazar: "y".repeat(161), seoBaslik: "t".repeat(201), seoAciklama: "a".repeat(401), kapak: "/" + "k".repeat(500) }),
    );
    expect(r).toEqual({
      ok: false,
      hatalar: {
        baslik: "En fazla 200 karakter.",
        slug: "En fazla 200 karakter.",
        ozet: "En fazla 600 karakter.",
        yazar: "En fazla 160 karakter.",
        seoBaslik: "En fazla 200 karakter.",
        seoAciklama: "En fazla 400 karakter.",
        kapak: "En fazla 500 karakter.",
      },
    });
    expect(await blogKaydet("jehat", null, form({ ...temel, govde: `<p>${"g".repeat(1_000_000)}</p>` }))).toEqual({
      ok: false,
      hatalar: { govde: "En fazla 1.000.000 karakter." },
    });
  });

  test("kategori: yok → null; başka sitenin kategorisi ve geçersiz değer reddedilir", async () => {
    const jehatKat = await kategoriEkle("jehat", "burun");
    const betulKat = await kategoriEkle("betul", "yuz");
    expect(await blogKaydet("jehat", null, form({ ...temel, kategoriId: String(betulKat) }))).toEqual({ ok: false, hatalar: { kategoriId: "Geçersiz kategori." } });
    for (const v of ["abc", "0", "-1", "999999"]) {
      expect(await blogKaydet("jehat", null, form({ ...temel, kategoriId: v }))).toEqual({ ok: false, hatalar: { kategoriId: "Geçersiz kategori." } });
    }
    expect(await yazilar()).toEqual([]);
    expect(await blogKaydet("jehat", null, form({ ...temel, kategoriId: String(jehatKat) }))).toMatchObject({ ok: true });
    expect(await blogKaydet("jehat", null, form({ ...temel, slug: "kategorisiz", kategoriId: "" }))).toMatchObject({ ok: true });
    expect((await yaziBul("jehat", "kategorisiz")).kategoriId).toBeNull();
    expect((await yaziBul("jehat", "burun-estetigi-sonrasi-bakim")).kategoriId).toBe(jehatKat);
  });
});

describe("blogKaydet slug", () => {
  beforeEach(() => girisYap("yonetici"));

  test("boş slug başlıktan üretilir; aynı sitede çakışma hata, başka sitede serbest; kendi slug'ıyla güncelleme serbest", async () => {
    const r = await blogKaydet("jehat", null, form(temel));
    if (!r.ok) throw new Error(JSON.stringify(r));
    expect(await yaziBul("jehat", "burun-estetigi-sonrasi-bakim")).toMatchObject({ id: r.id });

    expect(await blogKaydet("jehat", null, form({ ...temel, baslik: "Başka", slug: "burun-estetigi-sonrasi-bakim" }))).toEqual({
      ok: false,
      hatalar: { slug: "Bu adres başka bir yazıda kullanılıyor." },
    });
    expect(await blogKaydet("jehat", null, form(temel))).toEqual({ ok: false, hatalar: { slug: "Bu adres başka bir yazıda kullanılıyor." } }); // üretilen slug da denetlenir
    expect(await blogKaydet("betul", null, form(temel))).toMatchObject({ ok: true });
    expect(await blogKaydet("jehat", r.id, form({ ...temel, slug: "burun-estetigi-sonrasi-bakim", baslik: "Yeni başlık" }))).toEqual({ ok: true, id: r.id });
    expect((await yazilar()).map((y) => y.baslik)).toEqual(["Yeni başlık"]);
  });

  test("başlıktan adres üretilemezse slug istenir", async () => {
    expect(await blogKaydet("jehat", null, form({ ...temel, baslik: "???" }))).toEqual({ ok: false, hatalar: { slug: "Başlıktan adres üretilemedi; bir adres girin." } });
    expect(await blogKaydet("jehat", null, form({ ...temel, baslik: "???", slug: "soru" }))).toMatchObject({ ok: true });
  });
});

describe("blogKaydet kayıt", () => {
  beforeEach(() => girisYap("yonetici"));

  test("durum yayında + tarih boş → kayıt anı; taslak + tarih boş → null; taslak tarihli → o tarih", async () => {
    const once = Date.now();
    expect(await blogKaydet("jehat", null, form({ ...temel, slug: "a", durum: "yayinda", yayinTarihi: "" }))).toMatchObject({ ok: true });
    const t = (await yaziBul("jehat", "a")).yayinTarihi!.getTime();
    expect(t).toBeGreaterThanOrEqual(once - 5000);
    expect(t).toBeLessThanOrEqual(Date.now() + 5000);

    expect(await blogKaydet("jehat", null, form({ ...temel, slug: "b", durum: "taslak", yayinTarihi: "" }))).toMatchObject({ ok: true });
    expect((await yaziBul("jehat", "b")).yayinTarihi).toBeNull();

    expect(await blogKaydet("jehat", null, form({ ...temel, slug: "c", durum: "taslak", yayinTarihi: "2026-12-05T10:30" }))).toMatchObject({ ok: true });
    expect((await yaziBul("jehat", "c")).yayinTarihi!.toISOString()).toBe("2026-12-05T07:30:00.000Z"); // İstanbul UTC+3
  });

  test("tüm alanlar saklanır, gövde temizlenmiş; site tazelenir; güncelleme aynı kaydı değiştirir", async () => {
    const kat = await kategoriEkle("jehat", "burun");
    const r = await blogKaydet(
      "jehat",
      null,
      form({
        ...temel,
        slug: "ornek",
        ozet: " Kısa özet ",
        govde: '<p>a</p><script>alert(1)</script><img src=x onerror=alert(1)><p style="x">b</p>',
        kapak: "/uploads/jehat/2026/12/k.webp",
        kategoriId: String(kat),
        yazar: "Dr. A",
        durum: "yayinda",
        yayinTarihi: "2026-01-02T03:04",
        seoBaslik: "SEO",
        seoAciklama: "SEO açıklama",
      }),
    );
    if (!r.ok) throw new Error(JSON.stringify(r));
    expect(revalidateTag).toHaveBeenCalledWith("site:jehat", { expire: 0 });
    expect(await yaziBul("jehat", "ornek")).toMatchObject({
      id: r.id,
      baslik: temel.baslik,
      ozet: "Kısa özet",
      govde: "<p>a</p><p>b</p>",
      kapak: "/uploads/jehat/2026/12/k.webp",
      kategoriId: kat,
      yazar: "Dr. A",
      durum: "yayinda",
      seoBaslik: "SEO",
      seoAciklama: "SEO açıklama",
    });
    expect((await yaziBul("jehat", "ornek")).yayinTarihi!.toISOString()).toBe("2026-01-02T00:04:00.000Z");

    vi.mocked(revalidateTag).mockClear();
    expect(await blogKaydet("jehat", r.id, form({ ...temel, slug: "ornek", baslik: "Değişti", ozet: "", kapak: "", yazar: "" }))).toEqual({ ok: true, id: r.id });
    expect(await yaziBul("jehat", "ornek")).toMatchObject({ baslik: "Değişti", ozet: null, kapak: null, yazar: null, kategoriId: null, durum: "taslak", yayinTarihi: null });
    expect(await yazilar()).toHaveLength(1);
    expect(revalidateTag).toHaveBeenCalledWith("site:jehat", { expire: 0 });
  });

  test("başka sitenin yazısı güncellenmez", async () => {
    const id = await ekle({ site: "betul", slug: "betul-yazisi", baslik: "Betül" });
    expect(await blogKaydet("jehat", id, form({ ...temel, slug: "ele-gecirildi" }))).toEqual({ ok: false, hatalar: { form: "Yazı bulunamadı." } });
    expect(await blogKaydet("jehat", 0, form(temel))).toEqual({ ok: false, hatalar: { form: "Yazı bulunamadı." } });
    expect((await yazilar("betul"))[0]).toMatchObject({ baslik: "Betül", slug: "betul-yazisi" });
    expect(revalidateTag).not.toHaveBeenCalled();
  });
});

describe("blogSil", () => {
  test("başka sitenin id'si silinmez; kendi sitesinde silinir ve site tazelenir", async () => {
    const id = await ekle({ slug: "silinecek" });
    await girisYap("yonetici");
    expect(await blogSil("betul", id)).toEqual({ ok: false, hata: "Yazı bulunamadı." });
    expect(await blogSil("jehat", 0)).toEqual({ ok: false, hata: "Yazı bulunamadı." });
    expect(await yazilar()).toHaveLength(1);
    expect(revalidateTag).not.toHaveBeenCalled();

    expect(await blogSil("jehat", id)).toEqual({ ok: true });
    expect(await yazilar()).toEqual([]);
    expect(revalidateTag).toHaveBeenCalledWith("site:jehat", { expire: 0 });
  });
});

describe("silmede veritabanı hatası", () => {
  test("blogSil / blogKategoriSil: günlüğe yalnız sabit metin + kod, ham hata (veri) yazılmaz", async () => {
    await girisYap("yonetici");
    const gunluk = vi.spyOn(console, "error").mockImplementation(() => {});
    const sil = vi.spyOn(db, "delete").mockImplementation(() => {
      throw Object.assign(new Error("Failed query: params: gizli@b.com"), { cause: { code: "ER_LOCK_DEADLOCK" } });
    });
    try {
      expect(await hata(() => blogSil("jehat", 1))).toBe("Error: blogSil: veritabanı hatası");
      expect(await hata(() => blogKategoriSil("jehat", 1))).toBe("Error: blogKategoriSil: veritabanı hatası");
      expect(gunluk.mock.calls).toEqual([
        ["blogSil: veritabanı hatası", "ER_LOCK_DEADLOCK"],
        ["blogKategoriSil: veritabanı hatası", "ER_LOCK_DEADLOCK"],
      ]);
    } finally {
      sil.mockRestore();
      gunluk.mockRestore();
    }
  });
});

describe("kategori", () => {
  beforeEach(() => girisYap("yonetici"));
  const kategoriler = (site: Site = "jehat") => db.select().from(blogKategori).where(eq(blogKategori.site, site));

  test("ekleme: slug addan; boş ad ve aynı kategori reddedilir; başka sitede serbest", async () => {
    expect(await blogKategoriKaydet("jehat", " Burun Estetiği ")).toEqual({ ok: true });
    expect(await kategoriler()).toEqual([expect.objectContaining({ ad: "Burun Estetiği", slug: "burun-estetigi", site: "jehat" })]);
    expect(revalidateTag).toHaveBeenCalledWith("site:jehat", { expire: 0 });

    vi.mocked(revalidateTag).mockClear();
    expect(await blogKategoriKaydet("jehat", "  ")).toEqual({ ok: false, hata: "Kategori adı gerekli." });
    expect(await blogKategoriKaydet("jehat", "???")).toEqual({ ok: false, hata: "Kategori adı gerekli." });
    expect(await blogKategoriKaydet("jehat", "burun estetiği")).toEqual({ ok: false, hata: "Bu kategori zaten var." });
    expect(await blogKategoriKaydet("jehat", "k".repeat(161))).toEqual({ ok: false, hata: "Metin çok uzun." });
    expect(await kategoriler()).toHaveLength(1);
    expect(revalidateTag).not.toHaveBeenCalled();
    expect(await blogKategoriKaydet("betul", "Burun Estetiği")).toEqual({ ok: true });
  });

  test("silme: yazılar kategorisiz kalır; başka sitenin kategorisi silinmez", async () => {
    const kat = await kategoriEkle("jehat", "burun");
    const id = await ekle({ slug: "x", kategoriId: kat });
    expect(await blogKategoriSil("betul", kat)).toEqual({ ok: false, hata: "Kategori bulunamadı." });
    expect(await blogKategoriSil("jehat", 0)).toEqual({ ok: false, hata: "Kategori bulunamadı." });
    expect(await kategoriler()).toHaveLength(1);
    expect(revalidateTag).not.toHaveBeenCalled();

    expect(await blogKategoriSil("jehat", kat)).toEqual({ ok: true });
    expect(await kategoriler()).toEqual([]);
    expect((await db.select().from(blogYazi).where(eq(blogYazi.id, id)))[0].kategoriId).toBeNull();
    expect(revalidateTag).toHaveBeenCalledWith("site:jehat", { expire: 0 });
  });
});

describe("medyaSil: blog kullanımı", () => {
  const png = async () => new File([await sharp({ create: { width: 10, height: 10, channels: 3, background: "#a33" } }).png().toBuffer()], "g.png", { type: "image/png" });
  const yukle = async (site: Site = "jehat") => {
    const r = await medyaKaydet(site, await png());
    if (!r.ok) throw new Error(r.hata);
    return r.medya;
  };

  test("blog kapağı olan görsel silinemez; kapak kalkınca silinir; başka sitenin yazısı engellemez", async () => {
    const m = await yukle();
    const id = await ekle({ slug: "kapakli", baslik: "Kapaklı yazı", kapak: m.url });
    await ekle({ site: "betul", slug: "betul", kapak: m.url });
    expect(await medyaSil("jehat", m.id)).toEqual({ ok: false, hata: 'Bu görsel "Kapaklı yazı" yazısının kapağında kullanılıyor; önce orada değiştirin.' });
    expect(await db.select().from(medya)).toHaveLength(1);
    await db.update(blogYazi).set({ kapak: null }).where(eq(blogYazi.id, id));
    expect(await medyaSil("jehat", m.id)).toEqual({ ok: true }); // betul'un kapağı jehat'in görselini tutmaz
  });

  test("gövdede <img src> olarak geçen görsel silinemez", async () => {
    const m = await yukle();
    const id = await ekle({ slug: "govdeli", baslik: "Gövdeli yazı", govde: `<p>a</p><img src="${m.url}" alt="" />` });
    expect(await medyaSil("jehat", m.id)).toEqual({ ok: false, hata: 'Bu görsel "Gövdeli yazı" yazısının gövdesinde kullanılıyor; önce orada değiştirin.' });
    expect(await db.select().from(medya)).toHaveLength(1);
    await db.update(blogYazi).set({ govde: "<p>a</p>" }).where(eq(blogYazi.id, id));
    expect(await medyaSil("jehat", m.id)).toEqual({ ok: true });
  });
});

describe("önizleme", () => {
  const params = (id: number | string, site = "jehat") => ({ params: Promise.resolve({ site, id: String(id) }), searchParams: Promise.resolve({}) });

  test("taslağı çizer; oturumsuz → giriş; başka site editörü 404; olmayan id ve başka sitenin yazısı 404; noindex", async () => {
    const id = await ekle({ slug: "taslak", baslik: "Taslak yazı", govde: "<h2>Ara başlık</h2><p>Taslak gövde</p>", durum: "taslak", yayinTarihi: null });
    expect(await hata(() => Onizleme(params(id)))).toMatch(GIRISE);

    await girisYap("editor", ["betul"]);
    expect(await hata(() => Onizleme(params(id)))).toBe(NOT_FOUND);
    expect(await hata(() => Onizleme(params(id, "betul")))).toBe(NOT_FOUND); // yazı jehat'in

    await girisYap("editor", ["jehat"]);
    const html = renderToStaticMarkup(await Onizleme(params(id)));
    expect(html).toContain("Taslak yazı");
    expect(html).toContain("<h2>Ara başlık</h2><p>Taslak gövde</p>");
    expect(html).toContain("Önizleme");
    expect(html).toContain("site-jehat");
    expect(html).toContain(`/panel/jehat/blog/${id}`);
    for (const k of [999999, "abc", "0"]) expect(await hata(() => Onizleme(params(k)))).toBe(NOT_FOUND);
    expect(onizlemeMeta.robots).toEqual({ index: false, follow: false });
  });
});

describe("liste sayfası", () => {
  test("durum rozetleri, kategori, bağlantılar; yalnız bu sitenin yazıları", async () => {
    const kat = await kategoriEkle("jehat", "Burun");
    await kategoriEkle("betul", "Betül kategorisi");
    const gun = 864e5;
    await ekle({ slug: "taslak-yazi", baslik: "Taslak Yazı", durum: "taslak" });
    await ekle({ slug: "yayinda-yazi", baslik: "Yayında Yazı", durum: "yayinda", yayinTarihi: new Date(Date.now() - gun), kategoriId: kat });
    await ekle({ slug: "zamanli-yazi", baslik: "Zamanlı Yazı", durum: "yayinda", yayinTarihi: new Date(Date.now() + gun) });
    await ekle({ site: "betul", slug: "betul-yazisi", baslik: "Betül Yazısı" });
    await girisYap("yonetici");

    const html = renderToStaticMarkup(await BlogListesi({ params: Promise.resolve({ site: "jehat" }), searchParams: Promise.resolve({}) }));
    const satir = (baslik: string) => html.split("<tr").find((s) => s.includes(baslik)) ?? "";
    expect(satir("Taslak Yazı")).toContain(">Taslak</span>");
    expect(satir("Taslak Yazı")).not.toContain("Sitede gör");
    expect(satir("Yayında Yazı")).toContain(">Yayında</span>");
    expect(satir("Yayında Yazı")).toContain("Burun");
    expect(satir("Yayında Yazı")).toContain("/blog/yayinda-yazi");
    expect(satir("Zamanlı Yazı")).toContain(">Zamanlandı</span>");
    expect(satir("Zamanlı Yazı")).not.toContain("Sitede gör");
    for (const b of ["Taslak Yazı", "Yayında Yazı", "Zamanlı Yazı"]) expect(satir(b)).toMatch(/\/panel\/jehat\/blog\/\d+"/);
    expect(html).toContain("/panel/jehat/blog/yeni");
    expect(html).toContain("Burun");
    expect(html).not.toContain("Betül Yazısı");
    expect(html).not.toContain("Betül kategorisi");
    expect(await hata(() => BlogListesi({ params: Promise.resolve({ site: "scarlet" }), searchParams: Promise.resolve({}) }))).toBe(NOT_FOUND);
  });
});

test("menü: Blog, Tedaviler'den sonra", () => {
  expect(menuOgeleri("jehat", "editor").map((m) => m.ad)).toEqual([
    "Pano", "Tedaviler", "Blog", "SSS ve Konular", "Instagram", "Hakkımda", "Form talepleri", "Medya", "Site ayarları",
  ]);
  expect(menuOgeleri("jehat", "editor")[2].href).toBe("/panel/jehat/blog");
});
