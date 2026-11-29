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
