import { and, asc, eq, sql } from "drizzle-orm";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { videoKaydet, videoSil } from "@/app/panel/(korumali)/[site]/instagram/actions";
import InstagramSayfasi from "@/app/panel/(korumali)/[site]/instagram/page";
import { konuKaydet, konuSil, sssKaydet, sssSil } from "@/app/panel/(korumali)/[site]/sss/actions";
import SssSayfasi from "@/app/panel/(korumali)/[site]/sss/page";
import { Sss } from "@/components/doktor/Sss";
import { Instagram } from "@/components/doktor/Seritler";
import { Konular } from "@/components/doktor/Seritler";
import { getDoktorSayfa } from "@/data/doktor";
import { db } from "@/db";
import { konu, kullanici, kullaniciSite, sss, video } from "@/db/schema";
import { hashPassword } from "@/lib/auth/password";
import { createSession } from "@/lib/auth/session";
import { siraKaydet } from "@/lib/panel/sira";
import { temizBio, temizSssHtml } from "@/lib/panel/temizle";
import { seedSite } from "../scripts/seed";

const ortam = vi.hoisted(() => ({ cerez: undefined as string | undefined }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => (ortam.cerez ? { value: ortam.cerez } : undefined) }),
  headers: async () => new Headers({ "x-site": "jehat" }),
}));
vi.mock("next/cache", () => ({ unstable_cache: (f: unknown) => f, revalidateTag: vi.fn() }));
// sayfalardaki istemci bileşenleri (SilDugmesi, formlar) router ister; sunucuda çizim için sahte
vi.mock("next/navigation", async (o) => ({ ...(await o<typeof import("next/navigation")>()), useRouter: () => ({ refresh() {}, push() {}, replace() {} }) }));
const { revalidateTag } = await import("next/cache");

const NOT_FOUND = "NEXT_HTTP_ERROR_FALLBACK;404";
const hata = async (f: () => Promise<unknown>) => {
  try {
    await f();
  } catch (e) {
    return (e as { digest?: string }).digest ?? String(e);
  }
  return "geçti";
};

async function girisYap(rol: "yonetici" | "editor", siteler: ("jehat" | "betul")[] = []) {
  const [r] = await db.insert(kullanici).values({ eposta: `${rol}-${siteler.join("-")}@b.com`, parolaHash: await hashPassword("x"), rol }).$returningId();
  for (const site of siteler) await db.insert(kullaniciSite).values({ kullaniciId: r.id, site });
  ortam.cerez = await createSession(r.id);
}

function form(alanlar: Record<string, string>): FormData {
  const f = new FormData();
  for (const [k, v] of Object.entries(alanlar)) f.append(k, v);
  return f;
}

beforeAll(async () => {
  await seedSite("jehat", "../jehat-kizilkan/index.html");
  await seedSite("betul", "../betul-kizilkan/index.html");
});

beforeEach(async () => {
  for (const t of ["oturum", "kullanici_site", "giris_deneme", "kullanici"]) await db.execute(sql.raw(`delete from ${t}`));
  for (const t of ["sss", "konu"]) await db.execute(sql.raw(`delete from ${t} where soru like 'Deneme%'`));
  await db.execute(sql.raw("delete from video where baslik like 'Deneme%'"));
  ortam.cerez = undefined;
  vi.mocked(revalidateTag).mockClear();
});

describe("temizleyici", () => {
  test("temizSssHtml: kısa kalın/eğik/bağlantı korunur, gerisi atılır", () => {
    expect(temizSssHtml("<strong>a</strong>")).toBe("<strong>a</strong>");
    expect(temizSssHtml("<em>a</em>")).toBe("<em>a</em>");
    expect(temizSssHtml("<img src=x onerror=alert(1)>")).toBe("");
    expect(temizSssHtml('<a href="javascript:alert(1)">x</a>')).toBe("<a>x</a>");
    expect(temizSssHtml('<a href="/kvkk" target="_blank" onclick="x">K</a>')).toBe('<a href="/kvkk">K</a>');
    expect(temizSssHtml("<script>x</script>y")).toBe("y");
    expect(temizSssHtml('<p class="a">p</p><b>b</b>')).toBe("pb");
    expect(temizSssHtml('<strong style="color:red" onclick="x">a</strong>')).toBe("<strong>a</strong>");
    expect(temizSssHtml("a < b & c")).toBe("a &lt; b &amp; c");
  });

  test("temizSssHtml: href yalnız http(s) ya da '/' ile başlayan göreli; protokol-göreli '//' ve diğerleri düşer", () => {
    const href = (h: string) => temizSssHtml(`<a href="${h}">x</a>`);
    expect(href("https://a.com/x?b=1")).toBe('<a href="https://a.com/x?b=1">x</a>');
    expect(href("http://a.com")).toBe('<a href="http://a.com">x</a>');
    expect(href("/kvkk")).toBe('<a href="/kvkk">x</a>');
    expect(href("//evil.com")).toBe("<a>x</a>");
    expect(href("/\\evil.com")).toBe("<a>x</a>");
    expect(href("/\t/evil.com")).toBe("<a>x</a>");
    expect(href("\t//evil.com")).toBe("<a>x</a>");
    expect(href("mailto:a@b.com")).toBe("<a>x</a>");
    expect(href("tel:+90")).toBe("<a>x</a>");
    expect(href("#bolum")).toBe("<a>x</a>");
    expect(href("kvkk")).toBe("<a>x</a>");
    expect(href("data:text/html,x")).toBe("<a>x</a>");
    expect(href("java&#115;cript:alert(1)")).toBe("<a>x</a>");
    expect(href("JaVaScRiPt:alert(1)")).toBe("<a>x</a>");
    expect(href("https:evil.com")).toBe("<a>x</a>");
  });

  test("temizBio: yalnız strong", () => {
    expect(temizBio("<em>x</em><strong>y</strong>")).toBe("x<strong>y</strong>");
    expect(temizBio('<strong class="a" onclick="x">y</strong><a href="/x">l</a><script>z</script>')).toBe("<strong>y</strong>l");
  });

  test("tohumdaki SSS cevapları temizleyiciden değişmeden geçer", async () => {
    const satirlar = await db.select().from(sss);
    expect(satirlar.length).toBeGreaterThan(10);
    for (const s of satirlar) expect(temizSssHtml(s.cevap)).toBe(s.cevap);
  });
});

describe("SSS kaydı", () => {
  test("cevap temizlenmiş yazılır; yeni kayıt sona eklenir; siteyi tazeler; sayfada görünür", async () => {
    await girisYap("yonetici");
    const once = (await db.select().from(sss).where(eq(sss.site, "jehat"))).length;
    const r = await sssKaydet("jehat", null, form({ soru: " Deneme soru? ", cevap: ' <strong>Evet</strong> <img src=x onerror=alert(1)><a href="javascript:alert(1)">tıkla</a> <a href="/kvkk" onclick="x">KVKK</a> ' }));
    expect(r).toMatchObject({ ok: true });
    expect(revalidateTag).toHaveBeenCalledWith("site:jehat", { expire: 0 });

    const [k] = await db.select().from(sss).where(and(eq(sss.site, "jehat"), eq(sss.soru, "Deneme soru?")));
    expect(k.cevap).toBe('<strong>Evet</strong> <a>tıkla</a> <a href="/kvkk">KVKK</a>');
    expect(k.sira).toBe(once);

    const s = await getDoktorSayfa("jehat");
    expect(s.sss.at(-1)).toEqual({ soru: "Deneme soru?", cevap: k.cevap });
    expect(renderToStaticMarkup(Sss({ s }))).toContain('<div class="answer"><strong>Evet</strong> <a>tıkla</a> <a href="/kvkk">KVKK</a></div>');
  });

  test("güncelleme: yalnız kendi sitesindeki kayıt; başka sitenin id'si 'bulunamadı'", async () => {
    await girisYap("yonetici");
    const r = await sssKaydet("jehat", null, form({ soru: "Deneme güncelle", cevap: "ilk" }));
    if (!r.ok) throw new Error("kayıt");
    expect(await sssKaydet("jehat", r.id, form({ soru: "Deneme güncelle 2", cevap: "<b>yeni</b>" }))).toEqual({ ok: true, id: r.id });
    expect((await db.select().from(sss).where(eq(sss.id, r.id)))[0]).toMatchObject({ soru: "Deneme güncelle 2", cevap: "yeni", site: "jehat" });
    // betul üzerinden jehat'in id'si
    expect(await sssKaydet("betul", r.id, form({ soru: "Deneme ele geçirme", cevap: "x" }))).toEqual({ ok: false, hatalar: { form: "Soru bulunamadı." } });
    expect((await db.select().from(sss).where(eq(sss.id, r.id)))[0].soru).toBe("Deneme güncelle 2");
    expect(await sssKaydet("jehat", 0, form({ soru: "Deneme", cevap: "x" }))).toEqual({ ok: false, hatalar: { form: "Soru bulunamadı." } });
  });

  test("doğrulama: boş soru/cevap, uzun soru, temizlenince boşalan cevap, aynı soru", async () => {
    await girisYap("yonetici");
    expect(await sssKaydet("jehat", null, form({ soru: " ", cevap: "" }))).toEqual({ ok: false, hatalar: { soru: "Bu alan boş bırakılamaz.", cevap: "Bu alan boş bırakılamaz." } });
    expect(await sssKaydet("jehat", null, form({ soru: "D".repeat(501), cevap: "x" }))).toEqual({ ok: false, hatalar: { soru: "En fazla 500 karakter." } });
    expect(await sssKaydet("jehat", null, form({ soru: "Deneme boşalan", cevap: "<img src=x onerror=alert(1)>" }))).toEqual({ ok: false, hatalar: { cevap: "Bu alan boş bırakılamaz." } });
    const r = await sssKaydet("jehat", null, form({ soru: "Deneme aynı", cevap: "x" }));
    if (!r.ok) throw new Error("kayıt");
    expect(await sssKaydet("jehat", null, form({ soru: "Deneme aynı", cevap: "y" }))).toEqual({ ok: false, hatalar: { soru: "Bu soru zaten var." } });
    expect(await sssKaydet("jehat", r.id, form({ soru: "Deneme aynı", cevap: "z" }))).toMatchObject({ ok: true }); // kendi sorusuyla güncelleme
    expect(await sssKaydet("betul", null, form({ soru: "Deneme aynı", cevap: "y" }))).toMatchObject({ ok: true }); // başka sitede serbest
    await db.delete(sss).where(eq(sss.soru, "Deneme aynı"));
    expect(await db.select().from(sss).where(eq(sss.soru, "Deneme boşalan"))).toEqual([]);
  });

  test("silme: siteyi tazeler; başka sitenin kaydı silinmez; yetkisiz → giriş/404", async () => {
    expect(await hata(() => sssSil("jehat", 1))).toMatch(/^NEXT_REDIRECT;.*;\/panel\/giris;/);
    await girisYap("yonetici");
    const r = await sssKaydet("jehat", null, form({ soru: "Deneme sil", cevap: "x" }));
    if (!r.ok) throw new Error("kayıt");
    expect(await sssSil("betul", r.id)).toEqual({ ok: false, hata: "Soru bulunamadı." });
    expect(await db.select().from(sss).where(eq(sss.id, r.id))).toHaveLength(1);
    vi.mocked(revalidateTag).mockClear();
    expect(await sssSil("jehat", r.id)).toEqual({ ok: true });
    expect(revalidateTag).toHaveBeenCalledWith("site:jehat", { expire: 0 });
    expect(await db.select().from(sss).where(eq(sss.id, r.id))).toHaveLength(0);
    expect(await sssSil("jehat", r.id)).toEqual({ ok: false, hata: "Soru bulunamadı." });

    const r2 = await sssKaydet("jehat", null, form({ soru: "Deneme sil 2", cevap: "x" }));
    if (!r2.ok) throw new Error("kayıt");
    await girisYap("editor", ["betul"]);
    expect(await hata(() => sssSil("jehat", r2.id))).toBe(NOT_FOUND);
    expect(await hata(() => sssKaydet("jehat", null, form({ soru: "Deneme x", cevap: "x" })))).toBe(NOT_FOUND);
  });

  test("sıralama: siraKaydet('sss') sırayı yazar ve siteyi tazeler", async () => {
    await girisYap("yonetici");
    const idler = (await db.select({ id: sss.id }).from(sss).where(eq(sss.site, "jehat")).orderBy(asc(sss.sira), asc(sss.id))).map((x) => x.id);
    try {
      expect(await siraKaydet("jehat", "sss", [...idler].reverse())).toEqual({ ok: true });
      expect(revalidateTag).toHaveBeenCalledWith("site:jehat", { expire: 0 });
      const s = await getDoktorSayfa("jehat");
      const sorular = await Promise.all([...idler].reverse().map(async (id) => (await db.select().from(sss).where(eq(sss.id, id)))[0].soru));
      expect(s.sss.map((x) => x.soru)).toEqual(sorular);
    } finally {
      await siraKaydet("jehat", "sss", idler);
    }
  });

  test("sıralama: 500'den fazla kimlik reddedilir", async () => {
    await girisYap("yonetici");
    const fazla = Array.from({ length: 501 }, (_, i) => i + 1);
    expect(await siraKaydet("jehat", "sss", fazla)).toEqual({ ok: false, hata: "Sıralama kaydedilemedi; sayfayı yenileyin." });
  });
});

describe("konular", () => {
  test("cevap düz metin: olduğu gibi saklanır, sayfada etiketler kaçırılarak çizilir", async () => {
    await girisYap("yonetici");
    const r = await konuKaydet("jehat", null, form({ soru: "Deneme konu", cevap: ' <b>kalın</b> <script>alert(1)</script> & "tırnak" ' }));
    expect(r).toMatchObject({ ok: true });
    expect(revalidateTag).toHaveBeenCalledWith("site:jehat", { expire: 0 });
    const [k] = await db.select().from(konu).where(and(eq(konu.site, "jehat"), eq(konu.soru, "Deneme konu")));
    expect(k.cevap).toBe('<b>kalın</b> <script>alert(1)</script> & "tırnak"');

    const html = renderToStaticMarkup(Konular({ s: await getDoktorSayfa("jehat") }));
    expect(html).toContain("&lt;b&gt;kalın&lt;/b&gt; &lt;script&gt;alert(1)&lt;/script&gt; &amp; &quot;tırnak&quot;");
    expect(html).not.toContain("<script>");

    expect(await konuKaydet("jehat", null, form({ soru: "Deneme konu", cevap: "y" }))).toEqual({ ok: false, hatalar: { soru: "Bu soru zaten var." } });
    expect(await konuKaydet("jehat", r.ok ? r.id : 0, form({ soru: "Deneme konu", cevap: "güncel" }))).toMatchObject({ ok: true });
    expect((await db.select().from(konu).where(eq(konu.id, k.id)))[0].cevap).toBe("güncel");
  });

  test("silme ve sıralama siteyi tazeler; başka sitenin kaydına dokunmaz", async () => {
    await girisYap("yonetici");
    const r = await konuKaydet("jehat", null, form({ soru: "Deneme konu sil", cevap: "x" }));
    if (!r.ok) throw new Error("kayıt");
    expect(await konuSil("betul", r.id)).toEqual({ ok: false, hata: "Konu bulunamadı." });
    expect(await konuKaydet("betul", r.id, form({ soru: "Deneme ele geçirme", cevap: "x" }))).toEqual({ ok: false, hatalar: { form: "Konu bulunamadı." } });
    const idler = (await db.select({ id: konu.id }).from(konu).where(eq(konu.site, "jehat")).orderBy(asc(konu.sira), asc(konu.id))).map((x) => x.id);
    vi.mocked(revalidateTag).mockClear();
    expect(await siraKaydet("jehat", "konu", [...idler].reverse())).toEqual({ ok: true });
    expect(revalidateTag).toHaveBeenCalledWith("site:jehat", { expire: 0 });
    expect(await siraKaydet("jehat", "konu", idler)).toEqual({ ok: true });
    vi.mocked(revalidateTag).mockClear();
    expect(await konuSil("jehat", r.id)).toEqual({ ok: true });
    expect(revalidateTag).toHaveBeenCalledWith("site:jehat", { expire: 0 });
    expect(await db.select().from(konu).where(eq(konu.id, r.id))).toHaveLength(0);
  });
});

describe("Instagram videoları", () => {
  const url = "https://www.instagram.com/op.dr.jehatkizilkan/reel/Deneme123/";

  test("kayıt: bağlantı, başlık, kapak; sona eklenir; siteyi tazeler; sayfada görünür", async () => {
    await girisYap("yonetici");
    const once = (await db.select().from(video).where(eq(video.site, "jehat"))).length;
    const r = await videoKaydet("jehat", null, form({ url: ` ${url} `, baslik: " Deneme video ", kapak: "/uploads/jehat/2026/12/abc.webp" }));
    expect(r).toMatchObject({ ok: true });
    expect(revalidateTag).toHaveBeenCalledWith("site:jehat", { expire: 0 });
    const [k] = await db.select().from(video).where(and(eq(video.site, "jehat"), eq(video.url, url)));
    expect(k).toMatchObject({ baslik: "Deneme video", kapak: "/uploads/jehat/2026/12/abc.webp", sira: once });

    const s = await getDoktorSayfa("jehat");
    expect(s.videolar.at(-1)).toEqual({ url, baslik: "Deneme video", kapak: "/uploads/jehat/2026/12/abc.webp" });
    expect(renderToStaticMarkup(Instagram({ s }))).toContain(`href="${url}"`);

    // kapak boş olabilir; güncelleme
    expect(await videoKaydet("jehat", k.id, form({ url, baslik: "Deneme video 2", kapak: "" }))).toEqual({ ok: true, id: k.id });
    expect((await db.select().from(video).where(eq(video.id, k.id)))[0]).toMatchObject({ baslik: "Deneme video 2", kapak: null });
  });

  test("bağlantı Instagram gönderisi olmalı: javascript: ve başka alan adları hata", async () => {
    await girisYap("yonetici");
    const mesaj = { ok: false, hatalar: { url: "Instagram gönderi bağlantısı girin." } };
    for (const kotu of [
      "javascript:alert(1)",
      "JaVaScRiPt:alert(1)",
      "",
      "https://evil.com/",
      "https://www.instagram.com.evil.com/reel/x/",
      "https://evil.com/www.instagram.com/",
      "https://notinstagram.com/p/x/",
      "http://www.instagram.com/p/x/",
      "//www.instagram.com/p/x/",
      "https://www.instagram.com/",
      "https://www.instagram.com\t/p/x/",
      "https://user@evil.com@www.instagram.com/p/x/",
      "instagram.com/p/x/",
      "https://www.instagram.com/op.dr.jehatkizilkan/",
      "https://www.instagram.com/explore/",
      "https://www.instagram.com/hesap/reel/",
      "https://www.instagram.com/a/b/reel/x/",
    ]) {
      expect(await videoKaydet("jehat", null, form({ url: kotu, baslik: "Deneme video", kapak: "" })), kotu).toEqual(mesaj);
    }
    expect(await videoKaydet("jehat", null, form({ url: "https://instagram.com/p/Deneme/", baslik: "Deneme video", kapak: "" }))).toMatchObject({ ok: true });
    for (const iyi of ["https://www.instagram.com/tv/Abc_1-2", "https://www.instagram.com/reels/Abc/", "https://www.instagram.com/uzmdrbetulkizilkan/reel/Df_x9ZnA6d7/"])
      expect(await videoKaydet("jehat", null, form({ url: iyi, baslik: "Deneme video", kapak: "" })), iyi).toMatchObject({ ok: true });
    expect(await db.select().from(video).where(eq(video.baslik, "Deneme video"))).toHaveLength(4);
  });

  test("doğrulama: başlık zorunlu, kapak güvenli bağlantı, aynı bağlantı bir kez", async () => {
    await girisYap("yonetici");
    expect(await videoKaydet("jehat", null, form({ url, baslik: " ", kapak: "javascript:alert(1)" }))).toEqual({
      ok: false,
      hatalar: { baslik: "Bu alan boş bırakılamaz.", kapak: "Geçerli bir bağlantı girin (https://…)." },
    });
    expect(await videoKaydet("jehat", null, form({ url, baslik: "D".repeat(201), kapak: "" }))).toEqual({ ok: false, hatalar: { baslik: "En fazla 200 karakter." } });
    const r = await videoKaydet("jehat", null, form({ url, baslik: "Deneme video", kapak: "" }));
    if (!r.ok) throw new Error("kayıt");
    expect(await videoKaydet("jehat", null, form({ url, baslik: "Deneme video b", kapak: "" }))).toEqual({ ok: false, hatalar: { url: "Bu bağlantı zaten ekli." } });
    expect(await videoKaydet("betul", null, form({ url, baslik: "Deneme video c", kapak: "" }))).toMatchObject({ ok: true }); // başka sitede serbest
    expect(await videoKaydet("betul", r.id, form({ url, baslik: "Deneme ele geçirme", kapak: "" }))).toEqual({ ok: false, hatalar: { form: "Video bulunamadı." } });
  });

  test("silme ve sıralama siteyi tazeler; yetki", async () => {
    expect(await hata(() => videoSil("jehat", 1))).toMatch(/^NEXT_REDIRECT;.*;\/panel\/giris;/);
    await girisYap("yonetici");
    const r = await videoKaydet("jehat", null, form({ url, baslik: "Deneme video", kapak: "" }));
    if (!r.ok) throw new Error("kayıt");
    expect(await videoSil("betul", r.id)).toEqual({ ok: false, hata: "Video bulunamadı." });
    const idler = (await db.select({ id: video.id }).from(video).where(eq(video.site, "jehat")).orderBy(asc(video.sira), asc(video.id))).map((x) => x.id);
    vi.mocked(revalidateTag).mockClear();
    expect(await siraKaydet("jehat", "video", [...idler].reverse())).toEqual({ ok: true });
    expect(revalidateTag).toHaveBeenCalledWith("site:jehat", { expire: 0 });
    expect(await siraKaydet("jehat", "video", idler)).toEqual({ ok: true });
    vi.mocked(revalidateTag).mockClear();
    expect(await videoSil("jehat", r.id)).toEqual({ ok: true });
    expect(revalidateTag).toHaveBeenCalledWith("site:jehat", { expire: 0 });
    await girisYap("editor", ["betul"]);
    expect(await hata(() => videoSil("jehat", 1))).toBe(NOT_FOUND);
    expect(await hata(() => videoKaydet("jehat", null, form({ url, baslik: "Deneme video", kapak: "" })))).toBe(NOT_FOUND);
  });
});

describe("sayfalar", () => {
  const sayfa = (site: string, ara: Record<string, string> = {}) => SssSayfasi({ params: Promise.resolve({ site }), searchParams: Promise.resolve(ara) });
  const igSayfa = (site: string, ara: Record<string, string> = {}) => InstagramSayfasi({ params: Promise.resolve({ site }), searchParams: Promise.resolve(ara) });

  test("SSS sayfası iki sekme gösterir: sorular ve konular; düzenleme formu açılır", async () => {
    await girisYap("yonetici");
    const [ilk] = await db.select().from(sss).where(eq(sss.site, "jehat")).orderBy(asc(sss.sira), asc(sss.id));
    const [ilkKonu] = await db.select().from(konu).where(eq(konu.site, "jehat")).orderBy(asc(konu.sira), asc(konu.id));
    const sorular = renderToStaticMarkup(await sayfa("jehat"));
    expect(sorular).toContain(ilk.soru);
    expect(sorular).not.toContain(ilkKonu.soru);
    expect(sorular).toMatch(/aria-current="page"[^>]*>Sıkça sorulan sorular/);
    const duzenle = renderToStaticMarkup(await sayfa("jehat", { duzenle: String(ilk.id) }));
    expect(duzenle).toContain('name="soru"');
    expect(duzenle).toContain("&lt;strong&gt;"); // yardım metni etiketleri gösterir
    const konular = renderToStaticMarkup(await sayfa("jehat", { sekme: "konu" }));
    expect(konular).toContain(ilkKonu.soru);
    expect(konular).not.toContain(ilk.soru);
    expect(renderToStaticMarkup(await sayfa("jehat", { sekme: "konu", duzenle: "yeni" }))).not.toContain("&lt;strong&gt;"); // konular düz metin: HTML yardımı yok
  });

  test("başka sitenin id'si düzenlenmez; yetkisiz → giriş/404", async () => {
    const [betul] = await db.select().from(sss).where(eq(sss.site, "betul"));
    expect(await hata(() => sayfa("jehat"))).toMatch(/^NEXT_REDIRECT;.*;\/panel\/giris;/);
    await girisYap("editor", ["betul"]);
    expect(await hata(() => sayfa("jehat"))).toBe(NOT_FOUND);
    expect(await hata(() => igSayfa("jehat"))).toBe(NOT_FOUND);
    expect(await hata(() => sayfa("scarlet"))).toBe(NOT_FOUND);
    await girisYap("yonetici");
    expect(renderToStaticMarkup(await sayfa("jehat", { duzenle: String(betul.id) }))).not.toContain('name="soru"');
  });

  test("Instagram sayfası videoları listeler ve formu açar", async () => {
    await girisYap("yonetici");
    const [ilk] = await db.select().from(video).where(eq(video.site, "jehat")).orderBy(asc(video.sira), asc(video.id));
    const liste = renderToStaticMarkup(await igSayfa("jehat"));
    expect(liste).toContain(ilk.baslik);
    const duzenle = renderToStaticMarkup(await igSayfa("jehat", { duzenle: String(ilk.id) }));
    expect(duzenle).toContain(`value="${ilk.url}"`);
    expect(renderToStaticMarkup(await igSayfa("jehat", { duzenle: "yeni" }))).toContain('name="url"');
  });
});
