import { and, eq } from "drizzle-orm";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, test, vi } from "vitest";
import { Digerleri } from "@/components/tedavi/Digerleri";
import { Icerik } from "@/components/tedavi/Icerik";
import { Kunye } from "@/components/tedavi/Kunye";
import { TedaviHero, emBaslik, sayfaBasligi } from "@/components/tedavi/TedaviHero";
import { getDoktorSayfa, getTedaviDetay, type DoktorSayfa, type TedaviSayfa } from "@/data/doktor";
import { db } from "@/db";
import { tedavi } from "@/db/schema";
import { siteDomain } from "@/lib/site";
import { seedDetay, seedSite } from "../scripts/seed";

vi.mock("next/cache", () => ({ unstable_cache: (f: unknown) => f, revalidateTag: () => {} }));

let s: DoktorSayfa;
let t: TedaviSayfa;
beforeAll(async () => {
  await seedSite("jehat", "../jehat-kizilkan/index.html");
  await seedDetay("jehat", ["jehat-vucut", "jehat-yuz-rekonstruktif", "jehat-meme-medikal"].map((f) => `../scripts/hizmetler/${f}.json`));
  await seedSite("betul", "../betul-kizilkan/index.html");
  await seedDetay("betul", ["../scripts/hizmetler/betul-mezoterapi.json"]);
  s = await getDoktorSayfa("jehat");
  t = (await getTedaviDetay("jehat", "liposuction"))!;
});

const ldOku = (html: string) => {
  const m = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html);
  return { ham: m![1], ld: JSON.parse(m![1]) as { "@graph": { "@type": string; mainEntity?: unknown[] }[] } };
};

describe("getTedaviDetay", () => {
  test("yayındaki detay; kardeşler aynı kategoriden, kendisi hariç", async () => {
    expect(t.tedavi).toMatchObject({ ad: "Liposuction", slug: "liposuction", kapak: "/img/jehat/tedavi/liposuction.webp" });
    expect(t.tedavi.detay.baslik).toBe("Liposuction (Yağ Aldırma)");
    expect(t.kategori.ad).toBe("Vücut Estetiği");
    expect(t.kardesler.length).toBeGreaterThan(5);
    expect(t.kardesler.map((k) => k.slug)).not.toContain("liposuction");
    const kat = s.kategoriler.find((k) => k.ad === "Vücut Estetiği")!;
    expect(t.kardesler).toEqual(kat.tedaviler.filter((k) => k.slug !== "liposuction"));
  });
  test("olmayan slug, başka sitenin slug'ı → null", async () => {
    expect(await getTedaviDetay("jehat", "yok")).toBeNull();
    expect(await getTedaviDetay("betul", "liposuction")).toBeNull();
  });
  test("harf duyarsız eşleşen slug satırın kendi yazımıyla döner (utf8mb4_turkish_ci; canonical bozulmaz)", async () => {
    for (const [istek, slug] of [["BOTOKS", "botoks"], ["LİPOSUCTİON", "liposuction"]]) {
      const b = (await getTedaviDetay("jehat", istek))!;
      expect(b.tedavi.slug).toBe(slug);
      expect(b.kardesler.map((k) => k.slug)).not.toContain(slug); // kendisi kardeş listesinde değil
    }
  });
  test("yayinda=false → null", async () => {
    const kosul = and(eq(tedavi.site, "jehat"), eq(tedavi.slug, "liposuction"));
    await db.update(tedavi).set({ yayinda: false }).where(kosul);
    try {
      expect(await getTedaviDetay("jehat", "liposuction")).toBeNull();
    } finally {
      await db.update(tedavi).set({ yayinda: true }).where(kosul);
    }
  });
  test("detayYayinda=false → null", async () => {
    const kosul = and(eq(tedavi.site, "jehat"), eq(tedavi.slug, "liposuction"));
    await db.update(tedavi).set({ detayYayinda: false }).where(kosul);
    try {
      expect(await getTedaviDetay("jehat", "liposuction")).toBeNull();
    } finally {
      await db.update(tedavi).set({ detayYayinda: true }).where(kosul);
    }
  });
});

describe("sayfa çıktısı", () => {
  test("siteDomain", () => {
    expect(siteDomain("jehat")).toBe("opdrjehatkizilkan.com");
    expect(siteDomain("betul")).toBe("dermatologbetulkizilkan.com");
  });
  test("başlık: parantezli kısım ya da son kelime <em>", () => {
    expect(renderToStaticMarkup(emBaslik("Liposuction (Yağ Aldırma)"))).toBe("Liposuction <em>(Yağ Aldırma)</em>");
    expect(renderToStaticMarkup(emBaslik("Akne ve Akne Sonrası Mezoterapi"))).toBe("Akne ve Akne Sonrası <em>Mezoterapi</em>");
    expect(renderToStaticMarkup(emBaslik("Botoks"))).toBe("Botoks");
  });
  test("başlık eski sayfadaki gibi tam adla (og:title ve MedicalWebPage.name de bu)", async () => {
    expect(sayfaBasligi(s, t)).toBe("Liposuction (Yağ Aldırma) | Op. Dr. Jehat Kızılkan");
    const b = (await getTedaviDetay("betul", "akne-mezoterapisi"))!;
    expect(sayfaBasligi(await getDoktorSayfa("betul"), b)).toBe("Akne ve Akne Sonrası Mezoterapi | Uzm. Dr. Betül Kızılkan");
    const { ld } = ldOku(renderToStaticMarkup(<TedaviHero s={s} t={t} />));
    expect((ld["@graph"][0] as { name?: string }).name).toBe("Liposuction (Yağ Aldırma) | Op. Dr. Jehat Kızılkan");
  });
  test("JSON-LD: MedicalWebPage, BreadcrumbList, FAQPage", () => {
    const { ld } = ldOku(renderToStaticMarkup(<TedaviHero s={s} t={t} />));
    expect(ld["@graph"].map((x) => x["@type"])).toEqual(["MedicalWebPage", "BreadcrumbList", "FAQPage"]);
    expect(ld["@graph"][2].mainEntity).toHaveLength(t.tedavi.detay.sss!.length);
    expect(JSON.stringify(ld)).toContain("https://opdrjehatkizilkan.com/tedaviler/liposuction");
  });
  test("JSON-LD içinde < kaçırılır", () => {
    const k = { ...t, tedavi: { ...t.tedavi, detay: { ...t.tedavi.detay, sss: [{ soru: "a</script><b>", cevap: "x < y" }] } } };
    const { ham, ld } = ldOku(renderToStaticMarkup(<TedaviHero s={s} t={k} />));
    expect(ham).not.toContain("<");
    expect(ham).toContain("\\u003c/script>");
    expect(ld["@graph"][2].mainEntity).toHaveLength(1);
  });
  test("hero: kırıntı yolu, kapak; kapak yoksa doktor portresi", () => {
    const html = renderToStaticMarkup(<TedaviHero s={s} t={t} />);
    expect(html).toContain('<a href="/">Ana sayfa</a>');
    expect(html).toContain('<a href="/#hizmetler">Vücut Estetiği</a>');
    expect(html).toContain('<figure class="sh-img"><img src="/img/jehat/tedavi/liposuction.webp"');
    expect(html).toContain("Son güncelleme: 30 Kasım 2026");
    const yok = renderToStaticMarkup(<TedaviHero s={s} t={{ ...t, tedavi: { ...t.tedavi, kapak: null } }} />);
    expect(yok).not.toContain("sh-img");
    expect(yok).toContain(`<figure class="hero-portrait"><img src="${s.ayar.portre}"`);
  });
  test("künye, beş bölüm, diğer işlemler", () => {
    expect(renderToStaticMarkup(<Kunye t={t} />)).toContain("<dt>Ameliyat süresi</dt>");
    const ic = renderToStaticMarkup(<Icerik s={s} t={t} />);
    for (const id of ["hakkinda", "kimlere", "surec", "iyilesme", "sss"]) {
      expect(ic).toContain(`href="#${id}"`);
      expect(ic).toContain(`id="${id}"`);
    }
    expect(ic).toContain("Konsültasyon talep et");
    expect(ic.match(/<details>/g)).toHaveLength(t.tedavi.detay.sss!.length);
    const dg = renderToStaticMarkup(<Digerleri t={t} />);
    expect(dg).toContain('href="/tedaviler/vaser-liposuction"');
    expect(dg).not.toContain('href="/tedaviler/liposuction"');
    expect(dg).toContain('href="/#hizmetler"');
  });
});
