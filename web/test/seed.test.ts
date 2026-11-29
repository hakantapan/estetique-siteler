import { and, asc, eq } from "drizzle-orm";
import { expect, test } from "vitest";
import { db } from "@/db";
import { siteAyar, sss, tedavi, tedaviKategori } from "@/db/schema";
import { seedSite } from "../scripts/seed";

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
  for (const v of [veri.hero.baslik, veri.eposta, veri.kvkk.eposta]) expect(v).not.toBe("");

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
});
