import { and, eq } from "drizzle-orm";
import { beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import Page, { generateMetadata } from "@/app/tedaviler/[slug]/page";
import { getTedaviDetay } from "@/data/doktor";
import { db } from "@/db";
import { tedavi } from "@/db/schema";
import { seedDetay, seedSite } from "../scripts/seed";

vi.mock("next/cache", () => ({ unstable_cache: (f: unknown) => f, revalidateTag: () => {} }));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "x-site": "jehat" }) }));
// getTedaviDetay gerçek çalışır; yalnız çağrılıp çağrılmadığı izlenir
vi.mock("@/data/doktor", async (orijinal) => {
  const m = await orijinal<typeof import("@/data/doktor")>();
  return { ...m, getTedaviDetay: vi.fn(m.getTedaviDetay) };
});

beforeAll(async () => {
  await seedSite("jehat", "../jehat-kizilkan/index.html");
  await seedDetay("jehat", ["jehat-vucut", "jehat-yuz-rekonstruktif", "jehat-meme-medikal"].map((f) => `../scripts/hizmetler/${f}.json`));
});
beforeEach(() => vi.mocked(getTedaviDetay).mockClear());

const params = (slug: string) => ({ params: Promise.resolve({ slug }), searchParams: Promise.resolve({}) });
const bulunamadi = { digest: expect.stringContaining("404") };

describe("/tedaviler/[slug] yol doğrulaması", () => {
  test("listedeki tam slug sayfayı çizer, canonical kayıttaki yazımla", async () => {
    expect(await Page(params("liposuction"))).toBeTruthy();
    expect(await generateMetadata(params("liposuction"))).toMatchObject({
      alternates: { canonical: "https://opdrjehatkizilkan.com/tedaviler/liposuction" },
    });
    expect(getTedaviDetay).toHaveBeenCalledWith("jehat", "liposuction");
  });

  // utf8mb4_turkish_ci harf duyarsız: veritabanı bu yazımları da eşleştirir, rota eşleştirmemeli
  test.each(["BOTOKS", "Botoks", "LİPOSUCTİON"])("büyük harfli slug %s 404; veritabanına ve önbelleğe inmez", async (slug) => {
    await expect(generateMetadata(params(slug))).rejects.toMatchObject(bulunamadi);
    await expect(Page(params(slug))).rejects.toMatchObject(bulunamadi);
    expect(getTedaviDetay).not.toHaveBeenCalled();
  });

  test("bilinmeyen slug 404; getTedaviDetay çağrılmaz (önbellek kaydı açılmaz)", async () => {
    await expect(generateMetadata(params("yok-boyle-bir-tedavi"))).rejects.toMatchObject(bulunamadi);
    await expect(Page(params("yok-boyle-bir-tedavi"))).rejects.toMatchObject(bulunamadi);
    expect(getTedaviDetay).not.toHaveBeenCalled();
  });

  test("detayı yayında olmayan ya da yayında olmayan tedavi 404", async () => {
    const kosul = and(eq(tedavi.site, "jehat"), eq(tedavi.slug, "liposuction"));
    try {
      await db.update(tedavi).set({ detayYayinda: false }).where(kosul);
      await expect(Page(params("liposuction"))).rejects.toMatchObject(bulunamadi);
      await db.update(tedavi).set({ detayYayinda: true, yayinda: false }).where(kosul);
      await expect(Page(params("liposuction"))).rejects.toMatchObject(bulunamadi);
      expect(getTedaviDetay).not.toHaveBeenCalled();
    } finally {
      await db.update(tedavi).set({ detayYayinda: true, yayinda: true }).where(kosul);
    }
  });
});
