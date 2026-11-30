import * as cheerio from "cheerio";
import { eq, sql } from "drizzle-orm";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { AyarFormu } from "@/app/panel/(korumali)/[site]/ayarlar/AyarFormu";
import { ayarKaydet } from "@/app/panel/(korumali)/[site]/ayarlar/actions";
import { getDoktorSayfa, siteMetin } from "@/data/doktor";
import { db } from "@/db";
import { kullanici, kullaniciSite, siteAyar, type SiteAyar } from "@/db/schema";
import { hashPassword } from "@/lib/auth/password";
import { bakimdaMi } from "@/lib/bakim";
import { createSession } from "@/lib/auth/session";
import { guvenliUrl } from "@/lib/panel/dogrula";
import { seedSite } from "../scripts/seed";

const ortam = vi.hoisted(() => ({ cerez: undefined as string | undefined }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => (ortam.cerez ? { value: ortam.cerez } : undefined) }),
  headers: async () => new Headers({ "x-site": "jehat" }),
}));
vi.mock("next/cache", () => ({ unstable_cache: (f: unknown) => f, revalidateTag: vi.fn() }));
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

const oku = async (site: "jehat" | "betul") => (await db.select().from(siteAyar).where(eq(siteAyar.site, site)))[0].veri;
const yaz = (site: "jehat" | "betul", veri: SiteAyar) => db.update(siteAyar).set({ veri }).where(eq(siteAyar.site, site));

/** Panel formunu sunucuda çizer ve tarayıcının göndereceği FormData'yı üretir (alan adları action ile uyumlu mu da sınanır). */
async function formVerisi(site: "jehat" | "betul"): Promise<FormData> {
  const ayar = await oku(site);
  const html = renderToStaticMarkup(
    createElement(AyarFormu, { site, ayar, metin: siteMetin(ayar, site), tedaviler: [{ slug: "burun-estetigi", ad: "Burun Estetiği" }] }),
  );
  const $ = cheerio.load(html);
  const f = new FormData();
  $("input[name], textarea[name]").each((_, e) => {
    const el = $(e);
    const ad = el.attr("name")!;
    if (el.attr("type") === "checkbox") {
      if (el.attr("checked") !== undefined) f.append(ad, el.attr("value") ?? "on");
    } else f.append(ad, e.tagName === "textarea" ? el.text() : (el.attr("value") ?? ""));
  });
  return f;
}

let jehat: SiteAyar, betul: SiteAyar;
beforeAll(async () => {
  await seedSite("jehat", "../jehat-kizilkan/index.html");
  await seedSite("betul", "../betul-kizilkan/index.html");
  jehat = await oku("jehat");
  betul = await oku("betul");
});

beforeEach(async () => {
  for (const t of ["oturum", "kullanici_site", "giris_deneme", "kullanici"]) await db.execute(sql.raw(`delete from ${t}`));
  ortam.cerez = undefined;
  vi.mocked(revalidateTag).mockClear();
});
afterEach(async () => {
  await yaz("jehat", jehat);
  await yaz("betul", betul);
});

async function girisYap(rol: "yonetici" | "editor", siteler: ("jehat" | "betul")[] = []) {
  const [r] = await db.insert(kullanici).values({ eposta: `${rol}@b.com`, parolaHash: await hashPassword("x"), rol }).$returningId();
  for (const site of siteler) await db.insert(kullaniciSite).values({ kullaniciId: r.id, site });
  ortam.cerez = await createSession(r.id);
}

describe("guvenliUrl", () => {
  test.each(["https://x", "http://x", "tel:4447799", "mailto:a@b.c", "/hakkimda", "/", "#iletisim", "/#iletisim", "", "HTTPS://X"])("güvenli: %j", (v) => {
    expect(guvenliUrl(v)).toBe(true);
  });
  test.each([
    "javascript:x", " javascript:x", "JAVASCRIPT:x", "data:text/html,x", "//evil.com", "/\\evil.com", "/\t/evil.com", "java\tscript:x", "ftp://x", "www.x.com", "x",
  ])("güvensiz: %j", (v) => {
    expect(guvenliUrl(v)).toBe(false);
  });
});

describe("ayarKaydet", () => {
  test("yetki: oturumsuz girişe yönlenir; atanmamış editör ve Scarlet 404; veri değişmez", async () => {
    const f = await formVerisi("jehat");
    f.set("telefon", "999");
    expect(await hata(() => ayarKaydet("jehat", f))).toMatch(/^NEXT_REDIRECT;.*;\/panel\/giris;/);
    await girisYap("editor", ["betul"]);
    expect(await hata(() => ayarKaydet("jehat", f))).toBe(NOT_FOUND);
    expect(await hata(() => ayarKaydet("scarlet", f))).toBe(NOT_FOUND);
    expect((await oku("jehat")).telefon).toBe(jehat.telefon);
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  test("form olduğu gibi gönderilince veri aynen kalır (alan adları uyumlu, eksik alan yok); metin tohumdan gelir", async () => {
    await girisYap("yonetici");
    for (const site of ["jehat", "betul"] as const) {
      expect(await ayarKaydet(site, await formVerisi(site))).toEqual({ ok: true });
    }
    expect(await oku("jehat")).toEqual(jehat);
    expect(await oku("betul")).toEqual(betul);
    expect(jehat.metin?.slogan).toEqual(["Doğal sonucun ", "cerrahi", " mimarisi."]);
    expect(jehat.metin?.birim).toEqual({ varsayilan: "tedavi" }); // kategori birimi tedavi_kategori.birim'de
  });

  test("geçerli kayıt site_ayar'ı günceller, siteyi tazeler; editör kendi sitesini kaydeder", async () => {
    await girisYap("editor", ["jehat"]);
    const f = await formVerisi("jehat");
    f.set("telefon", "444 0 000");
    f.set("randevuUrl", "https://randevu.example/jehat");
    f.set("sosyal.instagram", "https://instagram.com/x");
    f.set("hero.deneyim.deger", "20+");
    f.set("oneCikan.1.hedef", "/tedaviler/burun-estetigi");
    f.delete("footerHizmetler.0.populer"); // işaretsiz onay kutusu gönderilmez
    f.set("bildirimEpostalari", " a@b.com , c@d.org ,");
    f.set("talepSaklamaAy", "24");
    f.set("metin.slogan.1", "estetik");
    f.set("metin.hakkimdaIkinci.dis", "on");
    expect(await ayarKaydet("jehat", f)).toEqual({ ok: true });
    expect(revalidateTag).toHaveBeenCalledWith("site:jehat", { expire: 0 });

    const v = await oku("jehat");
    expect(v).toMatchObject({
      telefon: "444 0 000",
      randevuUrl: "https://randevu.example/jehat",
      sosyal: { ...jehat.sosyal, instagram: "https://instagram.com/x" },
      hero: { ...jehat.hero, deneyim: { ...jehat.hero.deneyim, deger: "20+" } },
      bildirimEpostalari: ["a@b.com", "c@d.org"],
      talepSaklamaAy: 24,
      foto: jehat.foto,
    });
    expect(v.oneCikan[1].hedef).toBe("/tedaviler/burun-estetigi");
    expect(v.footerHizmetler[0]).toEqual({ ...jehat.footerHizmetler[0], populer: false });
    expect(v.metin?.slogan).toEqual(["Doğal sonucun ", "estetik", " mimarisi."]);
    expect(v.metin?.hakkimdaIkinci.dis).toBe(true);
    expect((await oku("betul")).telefon).toBe(betul.telefon);
  });

  test("tehlikeli bağlantı reddedilir, kayıt değişmez, site tazelenmez", async () => {
    await girisYap("yonetici");
    const f = await formVerisi("jehat");
    f.set("telefon", "değişmemeli");
    f.set("randevuUrl", "javascript:alert(1)");
    f.set("sosyal.tiktok", "data:text/html,x");
    f.set("oneCikan.0.hedef", "//evil.com");
    f.set("metin.hakkimdaIkinci.href", "JAVASCRIPT:x");
    f.set("portre", "javascript:x");
    f.set("foto", "//evil.com/a.webp");
    const msg = "Geçerli bir bağlantı girin (https://…).";
    expect(await ayarKaydet("jehat", f)).toEqual({
      ok: false,
      hatalar: { randevuUrl: msg, "sosyal.tiktok": msg, "oneCikan.0.hedef": msg, "metin.hakkimdaIkinci.href": msg, portre: msg, foto: msg },
    });
    expect(await oku("jehat")).toEqual(jehat);
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  test("footerUyari boş bırakılamaz; boşluklar da boş sayılır", async () => {
    await girisYap("yonetici");
    for (const bos of ["", "   "]) {
      const f = await formVerisi("betul");
      f.set("footerUyari", bos);
      expect(await ayarKaydet("betul", f)).toEqual({ ok: false, hatalar: { footerUyari: "Bu alan boş bırakılamaz." } });
    }
    expect(await oku("betul")).toEqual(betul);
  });

  test.each(["0", "61", "-1", "1.5", "on iki", ""])("talepSaklamaAy %j geçersiz", async (ay) => {
    await girisYap("yonetici");
    const f = await formVerisi("jehat");
    f.set("talepSaklamaAy", ay);
    const r = await ayarKaydet("jehat", f);
    expect(r).toEqual({ ok: false, hatalar: { talepSaklamaAy: "1 ile 60 arasında bir tam sayı girin." } });
    expect(await oku("jehat")).toEqual(jehat);
  });

  test.each(["1", "60"])("talepSaklamaAy %s sınırda geçerli", async (ay) => {
    await girisYap("yonetici");
    const f = await formVerisi("jehat");
    f.set("talepSaklamaAy", ay);
    expect(await ayarKaydet("jehat", f)).toEqual({ ok: true });
    expect((await oku("jehat")).talepSaklamaAy).toBe(Number(ay));
  });

  test("footer listesi: etiketsiz ve slug'sız satır ile yinelenen etiket hata; slug'lı etiketsiz satır geçerli", async () => {
    await girisYap("yonetici");
    const f = await formVerisi("jehat");
    const n = jehat.footerHizmetler.length;
    f.set(`footerHizmetler.${n}.slug`, "");
    f.set(`footerHizmetler.${n}.etiket`, "  ");
    f.set(`footerHizmetler.${n + 1}.slug`, "");
    f.set(`footerHizmetler.${n + 1}.etiket`, jehat.footerHizmetler[0].etiket.toLocaleUpperCase("tr")); // büyük/küçük harf farkı yinelenme sayılır
    f.set(`footerHizmetler.${n + 2}.slug`, "burun-estetigi");
    f.set(`footerHizmetler.${n + 2}.etiket`, "");
    const r = await ayarKaydet("jehat", f);
    expect(r.ok).toBe(false);
    expect(!r.ok && Object.keys(r.hatalar).sort()).toEqual([`footerHizmetler.${n}.etiket`, `footerHizmetler.${n + 1}.etiket`].sort());
    expect(await oku("jehat")).toEqual(jehat);

    f.delete(`footerHizmetler.${n}.slug`);
    f.delete(`footerHizmetler.${n}.etiket`);
    f.delete(`footerHizmetler.${n + 1}.slug`);
    f.delete(`footerHizmetler.${n + 1}.etiket`);
    expect(await ayarKaydet("jehat", f)).toEqual({ ok: true });
    expect((await oku("jehat")).footerHizmetler.at(-1)).toEqual({ slug: "burun-estetigi", etiket: "", populer: false });
  });

  test("bildirim e-postalarında geçersiz adres hata; boş liste geçerli", async () => {
    await girisYap("yonetici");
    const f = await formVerisi("jehat");
    f.set("bildirimEpostalari", "a@b.com, bozuk, c@d");
    const r = await ayarKaydet("jehat", f);
    expect(r.ok).toBe(false);
    expect(!r.ok && r.hatalar.bildirimEpostalari).toContain("bozuk");
    expect(await oku("jehat")).toEqual(jehat);
    f.set("bildirimEpostalari", "");
    expect(await ayarKaydet("jehat", f)).toEqual({ ok: true });
    expect((await oku("jehat")).bildirimEpostalari).toEqual([]);
  });

  test("bakım işaretsizse false, işaretliyse true kaydedilir", async () => {
    await girisYap("yonetici");
    const f = await formVerisi("jehat");
    f.set("bakim", "on");
    expect(await ayarKaydet("jehat", f)).toEqual({ ok: true });
    expect((await oku("jehat")).bakim).toBe(true);
    f.delete("bakim");
    expect(await ayarKaydet("jehat", f)).toEqual({ ok: true });
    expect((await oku("jehat")).bakim).toBe(false);
  });

  test("ad, telefon, e-posta zorunlu; e-posta ve (doluysa) KVKK e-postası geçerli olmalı; kayıt değişmez", async () => {
    await girisYap("yonetici");
    const f = await formVerisi("jehat");
    f.set("ad", " ");
    f.set("telefon", "");
    f.set("eposta", "");
    f.set("kvkk.eposta", "kvkk@");
    expect(await ayarKaydet("jehat", f)).toEqual({
      ok: false,
      hatalar: { ad: "Bu alan boş bırakılamaz.", telefon: "Bu alan boş bırakılamaz.", eposta: "Bu alan boş bırakılamaz.", "kvkk.eposta": "Geçerli bir e-posta girin." },
    });
    f.set("ad", "X");
    f.set("telefon", "1");
    f.set("eposta", "a@b");
    f.set("kvkk.eposta", "");
    expect(await ayarKaydet("jehat", f)).toEqual({ ok: false, hatalar: { eposta: "Geçerli bir e-posta girin." } });
    expect(await oku("jehat")).toEqual(jehat);
  });

  test("bakım anahtarı kayıttan hemen sonra bu süreçte geçerli (önbellek boşalır)", async () => {
    await girisYap("yonetici");
    expect(await bakimdaMi("jehat")).toBe(false); // önbelleğe girer
    const f = await formVerisi("jehat");
    f.set("bakim", "on");
    expect(await ayarKaydet("jehat", f)).toEqual({ ok: true });
    expect(await bakimdaMi("jehat")).toBe(true);
    f.delete("bakim");
    expect(await ayarKaydet("jehat", f)).toEqual({ ok: true });
    expect(await bakimdaMi("jehat")).toBe(false);
  });

  test("site, istemci alanından değil parametreden alınır: betul çağrısı jehat kaydını değiştirmez", async () => {
    await girisYap("yonetici");
    const f = await formVerisi("jehat");
    f.set("site", "jehat");
    f.set("telefon", "BETUL-TEL");
    expect(await ayarKaydet("betul", f)).toEqual({ ok: true });
    expect((await oku("betul")).telefon).toBe("BETUL-TEL");
    expect((await oku("jehat")).telefon).toBe(jehat.telefon);
    expect(revalidateTag).toHaveBeenCalledWith("site:betul", { expire: 0 });
  });
});

test("form React uyarısı (örn. eksik key) vermeden çizilir", async () => {
  const spy = vi.spyOn(console, "error").mockImplementation(() => {});
  await formVerisi("jehat");
  expect(spy).not.toHaveBeenCalled();
  spy.mockRestore();
});

describe("getDoktorSayfa metin", () => {
  test("ayar.metin varsa onu kullanır; yoksa koddaki sabite düşer", async () => {
    const v = structuredClone(jehat);
    v.metin = { ...v.metin!, slogan: ["Yeni ", "slogan", "."] };
    await yaz("jehat", v);
    expect((await getDoktorSayfa("jehat")).metin.slogan).toEqual(["Yeni ", "slogan", "."]);
    delete v.metin;
    await yaz("jehat", v);
    expect((await getDoktorSayfa("jehat")).metin.slogan).toEqual(["Doğal sonucun ", "cerrahi", " mimarisi."]);
  });
});
