import { eq } from "drizzle-orm";
import { afterEach, beforeAll, describe, expect, test } from "vitest";
import { db } from "@/db";
import { siteAyar } from "@/db/schema";
import { bakimdaMi, bakimMuaf, bakimOnbellekTemizle } from "@/lib/bakim";
import { seedSite } from "../scripts/seed";

beforeAll(async () => {
  await seedSite("jehat", "../jehat-kizilkan/index.html");
});
afterEach(() => bakimOnbellekTemizle());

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
])("bakimMuaf(%s) = %s", (yol, beklenen) => {
  expect(bakimMuaf(yol)).toBe(beklenen);
});
