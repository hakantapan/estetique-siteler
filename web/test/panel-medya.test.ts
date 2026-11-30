import { mkdir, mkdtemp, readdir, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { and, eq, inArray, sql } from "drizzle-orm";
import sharp from "sharp";
import { afterAll, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { medyaAltKaydet, medyaKaldir, medyaListe } from "@/app/panel/(korumali)/[site]/medya/actions";
import { GET } from "@/app/uploads/[...yol]/route";
import { db } from "@/db";
import { kullanici, kullaniciSite, medya, siteAyar, tedavi, video } from "@/db/schema";
import { hashPassword } from "@/lib/auth/password";
import { createSession } from "@/lib/auth/session";
import { medyaKaydet, medyaSil, medyaUrl, yuklemeKoku } from "@/lib/medya";
import { seedSite } from "../scripts/seed";

const ortam = vi.hoisted(() => ({ cerez: undefined as string | undefined }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => (ortam.cerez ? { value: ortam.cerez } : undefined) }),
  headers: async () => new Headers({ "x-site": "jehat" }),
}));
vi.mock("next/cache", () => ({ unstable_cache: (f: unknown) => f, revalidateTag: vi.fn() }));

const NOT_FOUND = "NEXT_HTTP_ERROR_FALLBACK;404";
const hata = async (f: () => Promise<unknown>) => {
  try {
    await f();
  } catch (e) {
    return (e as { digest?: string }).digest ?? String(e);
  }
  return "geçti";
};

let kok: string;
const dosyalar = async () => (await readdir(kok, { recursive: true, withFileTypes: true })).filter((d) => d.isFile());
const satirlar = () => db.select().from(medya);
const png = async (w = 3000, h = 1000) =>
  new File([await sharp({ create: { width: w, height: h, channels: 3, background: "#a33" } }).png().toBuffer()], "portre.png", { type: "image/png" });

async function girisYap(rol: "yonetici" | "editor", siteler: ("jehat" | "betul")[] = []) {
  const [r] = await db.insert(kullanici).values({ eposta: `${rol}@b.com`, parolaHash: await hashPassword("x"), rol }).$returningId();
  for (const site of siteler) await db.insert(kullaniciSite).values({ kullaniciId: r.id, site });
  ortam.cerez = await createSession(r.id);
}

beforeAll(async () => {
  kok = await mkdtemp(join(tmpdir(), "medya-test-"));
  process.env.UPLOAD_DIR = kok;
  delete process.env.MEDIA_BASE_URL;
  await seedSite("jehat", "../jehat-kizilkan/index.html");
});
afterAll(async () => {
  await db.delete(medya);
  await rm(kok, { recursive: true, force: true });
});
beforeEach(async () => {
  for (const t of ["oturum", "kullanici_site", "giris_deneme", "kullanici", "medya"]) await db.execute(sql.raw(`delete from ${t}`));
  await rm(kok, { recursive: true, force: true });
  await mkdir(kok);
  ortam.cerez = undefined;
});

describe("medyaKaydet", () => {
  test("PNG → WebP, uzun kenar 2000; kayıt ve dosya <site>/<yyyy>/<mm>/ altında", async () => {
    const r = await medyaKaydet("jehat", await png());
    if (!r.ok) throw new Error(r.hata);
    const [k] = await satirlar();
    const simdi = new Date();
    const ay = `${simdi.getFullYear()}/${String(simdi.getMonth() + 1).padStart(2, "0")}`;
    expect(k).toMatchObject({ id: r.medya.id, site: "jehat", ad: "portre.png", mime: "image/webp", genislik: 2000, yukseklik: 667 });
    expect(k.dosya).toMatch(new RegExp(`^jehat/${ay}/[0-9a-f]{24}\\.webp$`));
    expect(r.medya.url).toBe(`/uploads/${k.dosya}`);
    const m = await sharp(join(kok, k.dosya)).metadata();
    expect([m.format, m.width, m.height]).toEqual(["webp", 2000, 667]);
    expect(k.boyut).toBe((await stat(join(kok, k.dosya))).size);
  });

  test("küçük görsel büyütülmez", async () => {
    const r = await medyaKaydet("jehat", await png(400, 300));
    expect(r.ok).toBe(true);
    expect((await satirlar())[0]).toMatchObject({ genislik: 400, yukseklik: 300 });
  });

  test.each([
    ["metin dosyası .jpg adıyla", new File(["merhaba dünya"], "foto.jpg", { type: "image/jpeg" }), "Dosya bir görsel değil."],
    ["9 MB", new File([new Uint8Array(9 * 1024 * 1024)], "buyuk.png", { type: "image/png" }), "Dosya en fazla 8 MB olabilir."],
    [
      "SVG",
      new File(['<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10"/></svg>'], "a.png", { type: "image/png" }),
      "Yalnız JPG, PNG ya da WebP yüklenebilir.",
    ],
    ["boş dosya", new File([], "bos.png", { type: "image/png" }), "Bir dosya seçin."],
  ])("%s reddedilir; diskte ve tabloda iz yok", async (_, dosya, mesaj) => {
    expect(await medyaKaydet("jehat", dosya)).toEqual({ ok: false, hata: mesaj });
    expect(await satirlar()).toEqual([]);
    expect(await dosyalar()).toEqual([]);
  });

  test("sıkıştırma bombası: küçük baytlı 8000×7000 (56 MP) PNG reddedilir; iz yok", async () => {
    const dosya = await png(8000, 7000);
    expect(dosya.size).toBeLessThan(1024 * 1024);
    expect(await medyaKaydet("jehat", dosya)).toEqual({ ok: false, hata: "Görsel çok büyük (en fazla 50 megapiksel)." });
    expect(await satirlar()).toEqual([]);
    expect(await dosyalar()).toEqual([]);
  });

  test("GIF (sharp okur ama izinli değil) reddedilir", async () => {
    const gif = await sharp({ create: { width: 4, height: 4, channels: 3, background: "#000" } }).gif().toBuffer();
    expect(await medyaKaydet("jehat", new File([gif], "a.webp", { type: "image/webp" }))).toEqual({ ok: false, hata: "Yalnız JPG, PNG ya da WebP yüklenebilir." });
    expect(await dosyalar()).toEqual([]);
  });

  test("üretimde göreli UPLOAD_DIR (~/… dahil) reddedilir; mutlak yol ve geliştirmede göreli yol geçer", () => {
    try {
      vi.stubEnv("NODE_ENV", "production");
      for (const d of ["~/domains/uploads", "./uploads", "uploads"]) {
        vi.stubEnv("UPLOAD_DIR", d);
        expect(() => yuklemeKoku()).toThrow("UPLOAD_DIR mutlak yol olmalı");
      }
      vi.stubEnv("UPLOAD_DIR", "/home/u1/domains/uploads");
      expect(yuklemeKoku()).toBe("/home/u1/domains/uploads");
      vi.stubEnv("NODE_ENV", "development");
      vi.stubEnv("UPLOAD_DIR", "./uploads");
      expect(yuklemeKoku()).toMatch(/\/uploads$/);
    } finally {
      vi.unstubAllEnvs(); // başarısız assert sonraki testlere NODE_ENV/UPLOAD_DIR sızdırmasın
    }
  });

  test("medyaUrl MEDIA_BASE_URL'i kullanır", () => {
    expect(medyaUrl("jehat/2026/11/a.webp")).toBe("/uploads/jehat/2026/11/a.webp");
    process.env.MEDIA_BASE_URL = "https://cdn.example/m/";
    expect(medyaUrl("jehat/2026/11/a.webp")).toBe("https://cdn.example/m/jehat/2026/11/a.webp");
    delete process.env.MEDIA_BASE_URL;
  });
});

describe("GET /uploads", () => {
  const iste = (yol: string[]) => GET(new Request("http://x/uploads"), { params: Promise.resolve({ yol }) });

  test("yüklenen dosya önbellek başlığıyla sunulur", async () => {
    const r = await medyaKaydet("jehat", await png(10, 10));
    if (!r.ok) throw new Error(r.hata);
    const res = await iste(r.medya.url.replace("/uploads/", "").split("/"));
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/webp");
    expect(res.headers.get("cache-control")).toBe("public, max-age=31536000, immutable");
    expect((await sharp(Buffer.from(await res.arrayBuffer())).metadata()).format).toBe("webp");
  });

  test.each([
    [["..", "..", "etc", "passwd"]],
    [["%2e%2e", "x"]],
    [["..", "x.webp"]],
    [["jehat", "..", "..", "x.webp"]],
    [["/etc/passwd"]],
    [["jehat/../../x.webp"]],
    [["jehat", "yok.webp"]],
    [["notlar.txt"]],
    [[]],
  ])("%j → 404", async (yol) => {
    await writeFile(join(kok, "notlar.txt"), "gizli");
    expect((await iste(yol)).status).toBe(404);
  });
});

describe("medya action'ları", () => {
  test("yetki: oturumsuz girişe yönlenir; atanmamış editör 404; iz yok (yükleme ucu: uretim.test.ts)", async () => {
    expect(await hata(() => medyaListe("jehat"))).toMatch(/^NEXT_REDIRECT;.*;\/panel\/giris;/);
    await girisYap("editor", ["betul"]);
    expect(await hata(() => medyaListe("jehat"))).toBe(NOT_FOUND);
    expect(await hata(() => medyaListe("scarlet"))).toBe(NOT_FOUND);
    expect(await hata(() => medyaKaldir("jehat", 1))).toBe(NOT_FOUND);
    expect(await satirlar()).toEqual([]);
    expect(await dosyalar()).toEqual([]);
  });

  test("listele, alt metin, sil", async () => {
    await girisYap("editor", ["jehat"]);
    const r = await medyaKaydet("jehat", await png(10, 10));
    if (!r.ok) throw new Error(r.hata);
    expect(await medyaListe("jehat")).toEqual([expect.objectContaining({ id: r.medya.id, url: r.medya.url, alt: null })]);
    expect(await medyaAltKaydet("jehat", r.medya.id, "  Doktor portresi  ")).toEqual({ ok: true });
    expect(await medyaAltKaydet("jehat", r.medya.id, "Doktor portresi")).toEqual({ ok: true }); // değişmeyen değer de başarılı
    expect((await satirlar())[0].alt).toBe("Doktor portresi");
    expect(await medyaKaldir("jehat", r.medya.id)).toEqual({ ok: true });
    expect(await satirlar()).toEqual([]);
    expect(await dosyalar()).toEqual([]);
  });

  test("başka sitenin medyası silinemez, alt metni değişmez; kayıt ve dosya kalır", async () => {
    const r = await medyaKaydet("betul", await png(10, 10));
    if (!r.ok) throw new Error(r.hata);
    await girisYap("editor", ["jehat"]);
    expect(await medyaKaldir("jehat", r.medya.id)).toEqual({ ok: false, hata: "Görsel bulunamadı." });
    expect(await medyaAltKaydet("jehat", r.medya.id, "x")).toEqual({ ok: false, hata: "Görsel bulunamadı." });
    expect(await hata(() => medyaKaldir("betul", r.medya.id))).toBe(NOT_FOUND);
    expect(await medyaSil("jehat", r.medya.id)).toEqual({ ok: false, hata: "Görsel bulunamadı." });
    expect(await satirlar()).toEqual([expect.objectContaining({ id: r.medya.id, alt: null })]);
    expect(await dosyalar()).toHaveLength(1);
  });

  test("site ayarlarında kullanılan görsel silinemez", async () => {
    const r = await medyaKaydet("jehat", await png(10, 10));
    if (!r.ok) throw new Error(r.hata);
    const [k] = await db.select().from(siteAyar).where(eq(siteAyar.site, "jehat"));
    await db.update(siteAyar).set({ veri: { ...k.veri, foto: r.medya.url } }).where(eq(siteAyar.site, "jehat"));
    try {
      expect(await medyaSil("jehat", r.medya.id)).toEqual({ ok: false, hata: "Bu görsel site ayarlarında kullanılıyor; önce orada değiştirin." });
      expect(await satirlar()).toHaveLength(1);
    } finally {
      await db.update(siteAyar).set({ veri: k.veri }).where(eq(siteAyar.site, "jehat"));
    }
  });

  test("tedavi kapağında kullanılan görsel silinemez; başka sitenin aynı adresli kapağı engellemez", async () => {
    const r = await medyaKaydet("jehat", await png(10, 10));
    if (!r.ok) throw new Error(r.hata);
    const kosul = and(eq(tedavi.site, "jehat"), eq(tedavi.slug, "botoks"));
    const [{ kapak }] = await db.select({ kapak: tedavi.kapak }).from(tedavi).where(kosul);
    await db.update(tedavi).set({ kapak: r.medya.url }).where(kosul);
    try {
      expect(await medyaSil("jehat", r.medya.id)).toEqual({ ok: false, hata: 'Bu görsel "Botoks (Botulinum Toksin)" tedavisinin kapağında kullanılıyor; önce orada değiştirin.' });
      expect(await satirlar()).toHaveLength(1);
    } finally {
      await db.update(tedavi).set({ kapak }).where(kosul);
    }
    expect(await medyaSil("jehat", r.medya.id)).toEqual({ ok: true });
  });

  test("video kapağında kullanılan görsel silinemez; başka sitenin aynı adresli kapağı engellemez", async () => {
    const r = await medyaKaydet("jehat", await png(10, 10));
    if (!r.ok) throw new Error(r.hata);
    const [v] = await db.insert(video).values({ site: "jehat", url: "https://www.instagram.com/p/MedyaDeneme/", baslik: "Medya denemesi", kapak: r.medya.url, sira: 99 }).$returningId();
    const [b] = await db.insert(video).values({ site: "betul", url: "https://www.instagram.com/p/MedyaDeneme/", baslik: "Medya denemesi", kapak: r.medya.url, sira: 99 }).$returningId();
    try {
      expect(await medyaSil("jehat", r.medya.id)).toEqual({ ok: false, hata: 'Bu görsel "Medya denemesi" videosunun kapağında kullanılıyor; önce orada değiştirin.' });
      expect(await satirlar()).toHaveLength(1);
      await db.delete(video).where(eq(video.id, v.id));
      expect(await medyaSil("jehat", r.medya.id)).toEqual({ ok: true }); // betul'un kapağı jehat'in görselini tutmaz
    } finally {
      await db.delete(video).where(inArray(video.id, [v.id, b.id]));
    }
  });
});
