import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeAll, describe, expect, test, vi } from "vitest";
import ListePage, { generateMetadata as listeMeta } from "@/app/blog/page";
import YaziPage, { generateMetadata as yaziMeta } from "@/app/blog/[slug]/page";
import sitemap, { sitemapGirdileri } from "@/app/sitemap";
import { MobilMenu, Nav } from "@/components/doktor/Nav";
import { getBlogListe, getBlogTaslak, getBlogYazi } from "@/data/blog";
import { getDoktorSayfa, type DoktorSayfa } from "@/data/doktor";
import { db } from "@/db";
import { blogKategori, blogYazi } from "@/db/schema";
import { seedSite } from "../scripts/seed";

vi.mock("next/cache", () => ({ unstable_cache: (f: unknown) => f, revalidateTag: () => {} }));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "x-site": "jehat" }) }));

beforeAll(async () => {
  await seedSite("jehat", "../jehat-kizilkan/index.html");
  await seedSite("betul", "../betul-kizilkan/index.html");
});
afterEach(async () => {
  await db.delete(blogYazi);
  await db.delete(blogKategori);
});

const GUN = 864e5;
const once = (gun: number) => new Date(Date.now() - gun * GUN);
const yaz = (v: Partial<typeof blogYazi.$inferInsert> & { slug: string }) =>
  db.insert(blogYazi).values({ site: "jehat", baslik: "Örnek yazı", govde: "<p>Gövde metni</p>", durum: "yayinda", yayinTarihi: once(1), ...v });

const bulunamadi = { digest: "NEXT_HTTP_ERROR_FALLBACK;404" };
const params = (slug: string) => ({ params: Promise.resolve({ slug }), searchParams: Promise.resolve({}) });
const render = async (p: Promise<React.ReactNode> | React.ReactNode) => renderToStaticMarkup(await p);

describe("getBlogListe", () => {
  test("yalnız yayında, tarihi gelmiş ve bu sitenin yazıları; yayın tarihine göre azalan", async () => {
    await db.insert(blogKategori).values({ site: "jehat", ad: "Burun", slug: "burun" });
    const [k] = await db.select().from(blogKategori);
    await yaz({ slug: "eski", yayinTarihi: once(3), ozet: "Kısa özet", kategoriId: k.id });
    await yaz({ slug: "yeni", yayinTarihi: once(1) });
    await yaz({ slug: "taslak", durum: "taslak", yayinTarihi: once(2) });
    await yaz({ slug: "yarin", yayinTarihi: new Date(Date.now() + GUN) });
    await yaz({ slug: "tarihsiz", yayinTarihi: null });
    await yaz({ slug: "betul-yazisi", site: "betul" });

    const liste = await getBlogListe("jehat");
    expect(liste.map((x) => x.slug)).toEqual(["yeni", "eski"]);
    expect(liste[1]).toMatchObject({ baslik: "Örnek yazı", ozet: "Kısa özet", kategori: "Burun", kapak: null });
    expect(liste[1].yayinTarihi).toBeInstanceOf(Date);
    expect(liste[0].kategori).toBeNull();
    expect((await getBlogListe("betul")).map((x) => x.slug)).toEqual(["betul-yazisi"]);
  });
});

describe("getBlogYazi / getBlogTaslak", () => {
  test("yayındaki yazı tüm alanlarıyla döner; farklı yazım, taslak, gelecek tarihli ve başka site null", async () => {
    await yaz({ slug: "ornek", yazar: "Dr. A", seoBaslik: "SEO", seoAciklama: "Açıklama" });
    await yaz({ slug: "taslak", durum: "taslak" });
    await yaz({ slug: "yarin", yayinTarihi: new Date(Date.now() + GUN) });

    expect(await getBlogYazi("jehat", "ornek")).toMatchObject({
      slug: "ornek",
      baslik: "Örnek yazı",
      govde: "<p>Gövde metni</p>",
      yazar: "Dr. A",
      seoBaslik: "SEO",
      seoAciklama: "Açıklama",
    });
    // utf8mb4_turkish_ci harf duyarsız: veritabanı bu yazımı eşleştirir, birebir karşılaştırma eşleştirmemeli
    expect(await getBlogYazi("jehat", "ORNEK")).toBeNull();
    expect(await getBlogYazi("jehat", "taslak")).toBeNull();
    expect(await getBlogYazi("jehat", "yarin")).toBeNull();
    expect(await getBlogYazi("betul", "ornek")).toBeNull();
  });

  test("getBlogTaslak durumdan bağımsız, yalnız kendi sitesinin yazısını verir; tarihsiz taslakta bugün", async () => {
    const [{ insertId }] = await yaz({ slug: "taslak", durum: "taslak", yayinTarihi: null });
    const y = await getBlogTaslak("jehat", insertId);
    expect(y).toMatchObject({ id: insertId, slug: "taslak", govde: "<p>Gövde metni</p>" });
    expect(Math.abs(y!.yayinTarihi.getTime() - Date.now())).toBeLessThan(60_000);
    expect(await getBlogTaslak("betul", insertId)).toBeNull();
    expect(await getBlogTaslak("jehat", insertId + 1000)).toBeNull();
  });
});

describe("kategori başka siteye aitse", () => {
  test("kategori adı gösterilmez (kategori eşleşmesi site ile de yapılır)", async () => {
    const [{ id: betulKat }] = await db.insert(blogKategori).values({ site: "betul", ad: "Betül kategorisi", slug: "betul" }).$returningId();
    const [{ insertId }] = await yaz({ slug: "yabanci", kategoriId: betulKat });
    expect((await getBlogListe("jehat"))[0]).toMatchObject({ slug: "yabanci", kategori: null });
    expect(await getBlogYazi("jehat", "yabanci")).toMatchObject({ kategori: null });
    expect(await getBlogTaslak("jehat", insertId)).toMatchObject({ kategori: null });
  });
});

describe("/blog", () => {
  test("yayında yazı yokken 404 (taslak ve gelecek tarihli sayılmaz)", async () => {
    await expect(ListePage()).rejects.toMatchObject(bulunamadi);
    await yaz({ slug: "taslak", durum: "taslak" });
    await yaz({ slug: "yarin", yayinTarihi: new Date(Date.now() + GUN) });
    await expect(ListePage()).rejects.toMatchObject(bulunamadi);
  });

  test("kart başlığı, özeti, tarihi ve /blog/ornek bağlantısı; menüde Blog seçili", async () => {
    await yaz({ slug: "ornek", baslik: "Burun estetiği sonrası", ozet: "İlk haftalar", yayinTarihi: new Date("2026-11-20T10:00:00Z"), kapak: "/uploads/k.webp" });
    const h = await render(ListePage());
    expect(h).toContain('href="/blog/ornek"');
    expect(h).toContain("Burun estetiği sonrası");
    expect(h).toContain("İlk haftalar");
    expect(h).toContain("20 Kasım 2026");
    expect(h).toContain('src="/uploads/k.webp"');
    expect(h).toContain('<a href="/blog" class="is-current">Blog</a>');
    expect(h).toContain('class="fnote"');
  });

  test("meta: başlık, canonical", async () => {
    await yaz({ slug: "ornek" });
    expect(await listeMeta()).toMatchObject({ title: "Blog | Op. Dr. Jehat Kızılkan", alternates: { canonical: "https://opdrjehatkizilkan.com/blog" } });
  });
});

describe("/blog/[slug]", () => {
  test("başlık, gövde HTML'i, tarih, yazar, footer uyarısı ve BlogPosting JSON-LD", async () => {
    const baslik = 'Kapak </script><b>"çıkış"</b>';
    const tarih = new Date("2026-11-20T10:00:00Z");
    await yaz({ slug: "ornek", baslik, govde: "<h2>Ara başlık</h2><p>Gövde <strong>kalın</strong></p>", yayinTarihi: tarih, ozet: "Özet", kapak: "/uploads/k.webp" });
    const h = await render(YaziPage(params("ornek")));

    expect(h).toContain("<h1>Kapak &lt;/script&gt;&lt;b&gt;&quot;çıkış&quot;&lt;/b&gt;</h1>");
    expect(h).toContain("<h2>Ara başlık</h2><p>Gövde <strong>kalın</strong></p>");
    expect(h).toContain("20 Kasım 2026");
    expect(h).toContain("Op. Dr. Jehat Kızılkan"); // yazar boş: doktorun adı
    expect(h).toContain('href="/blog"');
    expect(h).toContain('class="fnote"');
    expect(h).toContain("Muayenenin yerini tutmaz.");

    const ham = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(h)![1];
    expect(ham).not.toContain("<");
    const ld = JSON.parse(ham);
    expect(ld).toMatchObject({
      "@type": "BlogPosting",
      headline: baslik,
      datePublished: "2026-11-20T10:00:00.000Z",
      author: { name: "Op. Dr. Jehat Kızılkan" },
      mainEntityOfPage: "https://opdrjehatkizilkan.com/blog/ornek",
    });
  });

  test("kapak görseli süs (alt boş); kayıttaki bozuk kapak (http://) sayfayı düşürmez, JSON-LD'de image olmaz", async () => {
    await yaz({ slug: "ornek", kapak: "/uploads/k.webp" });
    const iyi = await render(YaziPage(params("ornek")));
    expect(iyi).toContain('class="bl-kapak" src="/uploads/k.webp" alt=""');
    expect(JSON.parse(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(iyi)![1]).image).toBe("https://opdrjehatkizilkan.com/uploads/k.webp");

    await yaz({ slug: "bozuk", kapak: "http://" });
    const h = await render(YaziPage(params("bozuk")));
    expect(JSON.parse(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(h)![1])).not.toHaveProperty("image");
  });

  test("yazar doluysa başlık altında görünür", async () => {
    await yaz({ slug: "ornek", yazar: "Dr. Ayşe Yazar" });
    expect(await render(YaziPage(params("ornek")))).toContain("Dr. Ayşe Yazar");
  });

  test("meta: SEO alanları yoksa başlık ve özet; canonical ve article", async () => {
    await yaz({ slug: "ornek", baslik: "Başlık", ozet: "Özet" });
    expect(await yaziMeta(params("ornek"))).toMatchObject({
      title: "Başlık | Op. Dr. Jehat Kızılkan",
      description: "Özet",
      alternates: { canonical: "https://opdrjehatkizilkan.com/blog/ornek" },
      openGraph: { type: "article", url: "https://opdrjehatkizilkan.com/blog/ornek" },
    });
    await db.update(blogYazi).set({ seoBaslik: "SEO başlığı", seoAciklama: "SEO açıklaması" });
    expect(await yaziMeta(params("ornek"))).toMatchObject({ title: "SEO başlığı", description: "SEO açıklaması" });
  });

  test.each(["yok", "ORNEK", "taslak", "yarin"])("%s 404", async (slug) => {
    await yaz({ slug: "ornek" });
    await yaz({ slug: "taslak", durum: "taslak" });
    await yaz({ slug: "yarin", yayinTarihi: new Date(Date.now() + GUN) });
    await expect(YaziPage(params(slug))).rejects.toMatchObject(bulunamadi);
    await expect(yaziMeta(params(slug))).rejects.toMatchObject(bulunamadi);
  });
});

describe("menü", () => {
  let s: DoktorSayfa;
  beforeAll(async () => {
    s = await getDoktorSayfa("jehat");
  });

  test("blogVar yalnız yayında yazı varken true", async () => {
    expect((await getDoktorSayfa("jehat")).blogVar).toBe(false);
    await yaz({ slug: "taslak", durum: "taslak" });
    expect((await getDoktorSayfa("jehat")).blogVar).toBe(false);
    await yaz({ slug: "ornek" });
    expect((await getDoktorSayfa("jehat")).blogVar).toBe(true);
    expect((await getDoktorSayfa("betul")).blogVar).toBe(false);
  });

  test("masaüstü ve mobil menüde Blog bağlantısı blogVar'a bağlı", () => {
    const var_ = { ...s, blogVar: true };
    const yok = { ...s, blogVar: false };
    expect(renderToStaticMarkup(<Nav s={var_} />)).toContain('<a href="/blog">Blog</a>');
    expect(renderToStaticMarkup(<MobilMenu s={var_} />)).toContain('<a href="/blog" data-mobil-menu="true">Blog</a>');
    expect(renderToStaticMarkup(<Nav s={yok} />)).not.toContain('href="/blog"');
    expect(renderToStaticMarkup(<MobilMenu s={yok} />)).not.toContain('href="/blog"');
    expect(renderToStaticMarkup(<Nav s={var_} aktif="blog" />)).toContain('<a href="/blog" class="is-current">Blog</a>');
  });
});

describe("sitemap", () => {
  test("yayındaki yazı /blog/<slug> olarak; /blog yalnız en az bir yazı varken; taslak ve gelecek tarihli yok", async () => {
    const kok = "https://opdrjehatkizilkan.com";
    const urller = async () => (await sitemapGirdileri("jehat")).map((x) => x.url);
    expect(await urller()).not.toContain(`${kok}/blog`);

    await yaz({ slug: "taslak", durum: "taslak" });
    await yaz({ slug: "yarin", yayinTarihi: new Date(Date.now() + GUN) });
    await yaz({ slug: "betul-yazisi", site: "betul" });
    expect(await urller()).not.toContain(`${kok}/blog`);

    await yaz({ slug: "ornek" });
    const url = await urller();
    expect(url).toContain(`${kok}/blog`);
    expect(url).toContain(`${kok}/blog/ornek`);
    expect(url.filter((u) => u.includes("/blog"))).toHaveLength(2);
    expect(new Set(url).size).toBe(url.length);
    expect((await sitemap())[0].url).toBe(`${kok}/`);
  });
});
