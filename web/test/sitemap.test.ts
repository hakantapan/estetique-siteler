import { and, eq } from "drizzle-orm";
import { beforeAll, describe, expect, test, vi } from "vitest";
import robots from "@/app/robots";
import sitemap, { sitemapGirdileri } from "@/app/sitemap";
import { bakimOnbellekTemizle } from "@/lib/bakim";
import { db } from "@/db";
import { siteAyar, tedavi } from "@/db/schema";
import { seedSite, seedDetay } from "../scripts/seed";

vi.mock("next/cache", () => ({ unstable_cache: (f: unknown) => f, revalidateTag: () => {} }));
// robots/sitemap x-site'ı next/headers'tan okur; testte proxy'nin yazdığı başlık taklit edilir
const baslik = vi.hoisted(() => ({ site: "jehat" }));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "x-site": baslik.site }) }));

beforeAll(async () => {
  await seedSite("jehat", "../jehat-kizilkan/index.html");
  await seedDetay("jehat", ["jehat-vucut", "jehat-yuz-rekonstruktif", "jehat-meme-medikal"].map((f) => `../scripts/hizmetler/${f}.json`));
  await seedSite("betul", "../betul-kizilkan/index.html");
  await seedDetay("betul", ["../scripts/hizmetler/betul-mezoterapi.json"]);
});

describe("sitemapGirdileri", () => {
  test("Jehat: ana sayfa, /hakkimda ve 49 detay sayfası; politika sayfaları yok", async () => {
    const g = await sitemapGirdileri("jehat");
    const url = g.map((x) => x.url);
    expect(url.slice(0, 2)).toEqual(["https://opdrjehatkizilkan.com/", "https://opdrjehatkizilkan.com/hakkimda"]);
    const detay = url.filter((u) => u.startsWith("https://opdrjehatkizilkan.com/tedaviler/"));
    expect(detay).toHaveLength(49);
    expect(url).toHaveLength(51);
    expect(new Set(url).size).toBe(51);
    expect(url).toContain("https://opdrjehatkizilkan.com/tedaviler/liposuction");
    for (const p of ["kvkk", "acik-riza", "gizlilik", "cerez-politikasi", "bakim", "panel"]) {
      expect(url.some((u) => u.includes(p)), p).toBe(false);
    }
  });

  test("Betül: kendi alan adı ve kendi tedavileri", async () => {
    const url = (await sitemapGirdileri("betul")).map((x) => x.url);
    expect(url.slice(0, 2)).toEqual(["https://dermatologbetulkizilkan.com/", "https://dermatologbetulkizilkan.com/hakkimda"]);
    expect(url).toHaveLength(2 + 15);
    expect(url.every((u) => u.startsWith("https://dermatologbetulkizilkan.com/"))).toBe(true);
    expect(url).toContain("https://dermatologbetulkizilkan.com/tedaviler/akne-mezoterapisi");
  });

  test("detayYayinda=false ya da yayinda=false olan tedavi listede yok", async () => {
    const kosul = and(eq(tedavi.site, "jehat"), eq(tedavi.slug, "liposuction"));
    const listedeVar = async () => (await sitemapGirdileri("jehat")).some((x) => x.url.endsWith("/tedaviler/liposuction"));
    try {
      await db.update(tedavi).set({ detayYayinda: false }).where(kosul);
      expect(await listedeVar()).toBe(false);
      await db.update(tedavi).set({ detayYayinda: true, yayinda: false }).where(kosul);
      expect(await listedeVar()).toBe(false);
    } finally {
      await db.update(tedavi).set({ detayYayinda: true, yayinda: true }).where(kosul);
    }
    expect(await listedeVar()).toBe(true);
  });

  test("Scarlet: henüz sayfası yok, boş", async () => {
    expect(await sitemapGirdileri("scarlet")).toEqual([]);
  });

  test("varsayılan dışa aktarım x-site'a göre çalışır", async () => {
    baslik.site = "betul";
    expect((await sitemap())[0].url).toBe("https://dermatologbetulkizilkan.com/");
    baslik.site = "jehat";
  });
});

describe("robots", () => {
  test("açık sitede /panel kapalı, sitemap alan adından", async () => {
    bakimOnbellekTemizle();
    expect(await robots()).toEqual({
      rules: { userAgent: "*", allow: "/", disallow: "/panel" },
      sitemap: "https://opdrjehatkizilkan.com/sitemap.xml",
    });
  });

  test("bakımdaki sitede (site_ayar yok ya da bakim=true) her şey kapalı", async () => {
    baslik.site = "scarlet";
    try {
      bakimOnbellekTemizle();
      expect(await robots()).toEqual({ rules: { userAgent: "*", disallow: "/" } });
    } finally {
      baslik.site = "jehat";
    }
    const [r] = await db.select().from(siteAyar).where(eq(siteAyar.site, "jehat"));
    try {
      await db.update(siteAyar).set({ veri: { ...r.veri, bakim: true } }).where(eq(siteAyar.site, "jehat"));
      bakimOnbellekTemizle();
      expect(await robots()).toEqual({ rules: { userAgent: "*", disallow: "/" } });
    } finally {
      await db.update(siteAyar).set({ veri: r.veri }).where(eq(siteAyar.site, "jehat"));
      bakimOnbellekTemizle();
    }
  });
});
