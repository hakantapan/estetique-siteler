import { eq } from "drizzle-orm";
import { afterEach, beforeAll, describe, expect, test, vi } from "vitest";
import { db } from "@/db";
import { siteAyar } from "@/db/schema";
import { bakimdaMi, bakimMuaf, bakimOnbellekTemizle } from "@/lib/bakim";
import { seedSite } from "../scripts/seed";

beforeAll(async () => {
  await seedSite("jehat", "../jehat-kizilkan/index.html");
});
afterEach(() => {
  bakimOnbellekTemizle();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

async function bakimYaz(deger: boolean) {
  const [r] = await db.select().from(siteAyar).where(eq(siteAyar.site, "jehat"));
  await db.update(siteAyar).set({ veri: { ...r.veri, bakim: deger } }).where(eq(siteAyar.site, "jehat"));
  return r.veri;
}

describe("bakimdaMi", () => {
  test("site_ayar kaydı yoksa bakımda (Scarlet)", async () => {
    expect(await bakimdaMi("scarlet")).toBe(true);
  });

  test("bakim alanını okur", async () => {
    const eski = await bakimYaz(false);
    try {
      expect(await bakimdaMi("jehat")).toBe(false);
      bakimOnbellekTemizle();
      await bakimYaz(true);
      expect(await bakimdaMi("jehat")).toBe(true);
    } finally {
      await db.update(siteAyar).set({ veri: eski }).where(eq(siteAyar.site, "jehat"));
    }
  });

  test("sonuç önbellekte kalır", async () => {
    const eski = await bakimYaz(false);
    try {
      expect(await bakimdaMi("jehat")).toBe(false);
      await bakimYaz(true);
      expect(await bakimdaMi("jehat")).toBe(false);
    } finally {
      await db.update(siteAyar).set({ veri: eski }).where(eq(siteAyar.site, "jehat"));
    }
  });
});

test("DB hatası: süresi geçmiş son değer, yoksa bakım; hata önbelleğe alınmaz", async () => {
  const eski = await bakimYaz(false);
  try {
    vi.useFakeTimers({ now: Date.now(), toFake: ["Date"] });
    expect(await bakimdaMi("jehat")).toBe(false); // önbelleğe false
    vi.setSystemTime(Date.now() + 60_000); // süre doldu
    const hata = vi.spyOn(console, "error").mockImplementation(() => {});
    const sorgu = vi
      .spyOn(db, "select")
      .mockImplementation((() => ({ from: () => ({ where: () => Promise.reject(new Error("db kapalı")) }) })) as never);
    expect(await bakimdaMi("jehat")).toBe(false); // son bilinen değer
    expect(await bakimdaMi("betul")).toBe(true); // hiç bilinmiyor → bakım
    expect(hata).toHaveBeenCalledWith("bakimdaMi: site_ayar okunamadı");
    sorgu.mockRestore();
    await bakimYaz(true);
    expect(await bakimdaMi("jehat")).toBe(true); // DB döndü: hata önbellekte değil, yeniden okunur
  } finally {
    await db.update(siteAyar).set({ veri: eski }).where(eq(siteAyar.site, "jehat"));
  }
});

test.each([
  ["/kvkk", true],
  ["/acik-riza", true],
  ["/gizlilik", true],
  ["/cerez-politikasi", true],
  ["/panel", true],
  ["/panel/giris", true],
  ["/bakim", true],
  ["/robots.txt", true],
  ["/panelx", false],
  ["/", false],
  ["/tedaviler/x", false],
  ["/api/talep", false],
  ["/api/temizlik", true],
  ["/api/panel/medya", true],
  ["/api/panelx", false],
])("bakimMuaf(%s) = %s", (yol, beklenen) => {
  expect(bakimMuaf(yol)).toBe(beklenen);
});
