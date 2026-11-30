import * as cheerio from "cheerio";
import { eq, sql } from "drizzle-orm";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { HakkimdaFormu } from "@/app/panel/(korumali)/[site]/hakkimda/HakkimdaFormu";
import { hakkimdaKaydet } from "@/app/panel/(korumali)/[site]/hakkimda/actions";
import HakkimdaSayfasi from "@/app/panel/(korumali)/[site]/hakkimda/page";
import { PageHeader } from "@/components/hakkimda/PageHeader";
import { Profil } from "@/components/hakkimda/Profil";
import { Hakkimda } from "@/components/doktor/Hakkimda";
import { getDoktorSayfa, getHakkimda } from "@/data/doktor";
import { db } from "@/db";
import { kullanici, kullaniciSite, ozgecmis, type OzgecmisVeri } from "@/db/schema";
import { hashPassword } from "@/lib/auth/password";
import { createSession } from "@/lib/auth/session";
import { seedHakkimda, seedSite } from "../scripts/seed";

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

type Site = "jehat" | "betul";
const oku = async (site: Site): Promise<OzgecmisVeri> => (await db.select().from(ozgecmis).where(eq(ozgecmis.site, site)))[0].veri;
const yaz = (site: Site, veri: OzgecmisVeri) => db.update(ozgecmis).set({ veri }).where(eq(ozgecmis.site, site));

/** Panel formunu sunucuda çizer ve tarayıcının göndereceği FormData'yı üretir (alan adları action ile uyumlu mu da sınanır). */
async function formVerisi(site: Site, veri?: OzgecmisVeri): Promise<FormData> {
  const html = renderToStaticMarkup(createElement(HakkimdaFormu, { site, veri: veri ?? (await oku(site)) }));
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
const sil = (f: FormData, onek: string) => [...f.keys()].filter((k) => k.startsWith(onek)).forEach((k) => f.delete(k));

const numaralar = (h: string) => [...h.matchAll(/<span class="num">(\d+)<\/span><h2>([^<]+)<\/h2>/g)].map((m) => `${m[1]} ${m[2]}`);
const profilHtml = async (site: Site) => renderToStaticMarkup(createElement(Profil, { s: await getHakkimda(site) }));

let jehat: OzgecmisVeri, betul: OzgecmisVeri;
beforeAll(async () => {
  for (const site of ["jehat", "betul"] as const) {
    await seedSite(site, `../${site}-kizilkan/index.html`);
    await seedHakkimda(site, `../doktor-${site}-kizilkan.html`);
  }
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

async function girisYap(rol: "yonetici" | "editor", siteler: Site[] = []) {
  const [r] = await db.insert(kullanici).values({ eposta: `${rol}@b.com`, parolaHash: await hashPassword("x"), rol }).$returningId();
  for (const site of siteler) await db.insert(kullaniciSite).values({ kullaniciId: r.id, site });
  ortam.cerez = await createSession(r.id);
}

describe("hakkimdaKaydet: yetki", () => {
  test("oturumsuz girişe yönlenir; atanmamış editör ve Scarlet 404; veri değişmez, site tazelenmez", async () => {
    const f = await formVerisi("jehat");
    f.set("tanitim", "değişti");
    expect(await hata(() => hakkimdaKaydet("jehat", f))).toMatch(/^NEXT_REDIRECT;.*;\/panel\/giris;/);
    await girisYap("editor", ["betul"]);
    expect(await hata(() => hakkimdaKaydet("jehat", f))).toBe(NOT_FOUND);
    expect(await hata(() => hakkimdaKaydet("scarlet", f))).toBe(NOT_FOUND);
    expect(await oku("jehat")).toEqual(jehat);
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  test("sayfa: oturumsuz girişe yönlenir, atanmamış editör 404; yönetici formu görür", async () => {
    const sayfa = (site: string) => HakkimdaSayfasi({ params: Promise.resolve({ site }) } as never);
    expect(await hata(() => sayfa("jehat"))).toMatch(/^NEXT_REDIRECT;.*;\/panel\/giris;/);
    await girisYap("editor", ["betul"]);
    expect(await hata(() => sayfa("jehat"))).toBe(NOT_FOUND);
    await girisYap("yonetici");
    expect(await hata(() => sayfa("scarlet"))).toBe(NOT_FOUND);
    const html = renderToStaticMarkup(await sayfa("betul"));
    expect(html).toContain('name="sayfa.bio"');
    expect(html).toContain("Ana sayfa bölümü");
    expect(html).toContain("Hakkımda sayfası");
  });
});

describe("hakkimdaKaydet: veri bütünlüğü", () => {
  test("form olduğu gibi gönderilince kayıt aynen kalır (bio, sayfa ve boş sertifikalar dahil)", async () => {
    await girisYap("yonetici");
    for (const [site, once] of [["jehat", jehat], ["betul", betul]] as const) {
      expect(await hakkimdaKaydet(site, await formVerisi(site))).toEqual({ ok: true });
      const sonra = await oku(site);
      expect(sonra).toEqual(once);
      expect(sonra.sayfa?.bio).toBe(once.sayfa?.bio);
      expect(sonra.sayfa?.bio).toContain("<strong>");
    }
    // tohum verisi: Jehat'te sayfa sertifikaları ve yayınlar yok, Betül'de ana sayfa sertifikaları yok
    expect(jehat.sayfa?.sertifikalar).toEqual([]);
    expect(betul.sertifikalar).toEqual([]);
  });

  test("formda olmayan alanlar (kayıtta sonradan eklenenler) korunur", async () => {
    await girisYap("yonetici");
    const ek = { ...jehat, kok: { a: 1 }, sayfa: { ...jehat.sayfa!, gelecek: ["x"] } } as OzgecmisVeri;
    await yaz("jehat", ek);
    const f = await formVerisi("jehat", ek);
    f.set("tanitim", "Yeni tanıtım");
    expect(await hakkimdaKaydet("jehat", f)).toEqual({ ok: true });
    expect(await oku("jehat")).toEqual({ ...ek, tanitim: "Yeni tanıtım" });
  });

  test("kayıtta sayfa yoksa form o bölümü göstermez, action sayfa oluşturmaz (gelen sayfa.* alanları yok sayılır)", async () => {
    await girisYap("yonetici");
    const { sayfa: _sayfa, ...sayfasiz } = jehat;
    void _sayfa;
    await yaz("jehat", sayfasiz);
    const f = await formVerisi("jehat", sayfasiz);
    expect([...f.keys()].filter((k) => k.startsWith("sayfa."))).toEqual([]);
    f.set("tanitim", "Yeni tanıtım");
    f.set("sayfa.baslik", "Sızan başlık");
    expect(await hakkimdaKaydet("jehat", f)).toEqual({ ok: true });
    const sonra = await oku("jehat");
    expect(sonra).toEqual({ ...sayfasiz, tanitim: "Yeni tanıtım" });
    expect("sayfa" in sonra).toBe(false);
  });

  test("kayıt yoksa 'kayıt yok' hatası", async () => {
    await girisYap("yonetici");
    const f = await formVerisi("jehat");
    await db.delete(ozgecmis).where(eq(ozgecmis.site, "jehat"));
    const r = await hakkimdaKaydet("jehat", f);
    expect(r).toMatchObject({ ok: false, hatalar: { form: expect.stringContaining("özgeçmiş") } });
    await db.insert(ozgecmis).values({ site: "jehat", veri: jehat });
  });
});

describe("hakkimdaKaydet: kayıt ve sayfa çıktısı", () => {
  test("ana sayfa bölümü: tanıtım, kayıtlar, diller, sertifikalar kaydolur; ana sayfada görünür; editör kendi sitesini kaydeder", async () => {
    await girisYap("editor", ["jehat"]);
    const f = await formVerisi("jehat");
    f.set("tanitim", "  Yeni tanıtım  ");
    f.set("egitim.0.yil", "Yıl notu");
    f.delete("egitim.0.guncel");
    f.set("egitim.9.yil", "2030");
    f.set("egitim.9.baslik", "Yeni eğitim");
    f.set("egitim.9.guncel", "on");
    sil(f, "calisma.0."); // satır silinince numaralar ardışık kalmaz
    sil(f, "diller.");
    f.set("diller.0", "Fransızca");
    f.set("sertifikalar.0", "  Sertifika A ");
    expect(await hakkimdaKaydet("jehat", f)).toEqual({ ok: true });
    expect(revalidateTag).toHaveBeenCalledWith("site:jehat", { expire: 0 });

    const v = await oku("jehat");
    expect(v.tanitim).toBe("Yeni tanıtım");
    expect(v.egitim[0]).toEqual({ ...jehat.egitim[0], yil: "Yıl notu", guncel: false });
    expect(v.egitim.at(-1)).toEqual({ yil: "2030", baslik: "Yeni eğitim", guncel: true });
    expect(v.calisma).toEqual(jehat.calisma.slice(1));
    expect(v.diller).toEqual(["Fransızca"]);
    expect(v.sertifikalar).toEqual(["Sertifika A"]);
    expect(v.sayfa).toEqual(jehat.sayfa);

    const html = renderToStaticMarkup(createElement(Hakkimda, { s: await getDoktorSayfa("jehat") }));
    expect(html).toContain("Yeni tanıtım");
    expect(html).toContain("<b>2030</b><span>Yeni eğitim</span>");
    expect(html).toContain("Fransızca");
  });

  test("Hakkımda sayfası: yeni deneyim satırı sayfada görünür; satır silme ve taşıma sırayı korur; kart alanları", async () => {
    await girisYap("yonetici");
    const f = await formVerisi("jehat");
    f.set("sayfa.deneyim.50.rol", "Yeni Rol Uzmanı");
    f.set("sayfa.deneyim.50.yer", "Yeni Hastane");
    f.set("sayfa.deneyim.50.yil", "2031");
    sil(f, "sayfa.deneyim.1."); // ikinci satır silindi
    f.set("sayfa.rozet", "Yeni Rozet");
    f.set("sayfa.eposta", "on");
    f.set("sayfa.bilgiler.20.etiket", "Telefon");
    f.set("sayfa.bilgiler.20.deger", "444");
    expect(await hakkimdaKaydet("jehat", f)).toEqual({ ok: true });

    const v = (await oku("jehat")).sayfa!;
    expect(v.deneyim).toHaveLength(jehat.sayfa!.deneyim.length);
    expect(v.deneyim.at(-1)).toEqual({ rol: "Yeni Rol Uzmanı", yer: "Yeni Hastane", yil: "2031", guncel: false });
    expect(v.deneyim[1]).toEqual(jehat.sayfa!.deneyim[2]);
    expect(v.eposta).toBe(true);
    expect(v.bilgiler.at(-1)).toEqual({ etiket: "Telefon", deger: "444" });

    const s = await getHakkimda("jehat");
    const html = renderToStaticMarkup(createElement(Profil, { s }));
    expect(html).toContain('<div class="role">Yeni Rol Uzmanı</div><div class="place">Yeni Hastane</div></div><span class="year">2031</span>');
    expect(html).toContain("Yeni Rozet");
    expect(html).toContain('class="pmail"');
    expect(html).toContain('<span class="l">Telefon</span><span class="v">444</span>');
    expect(renderToStaticMarkup(createElement(PageHeader, { h: s.hakkimda }))).toContain("<h1>Op. Dr. Jehat <em>Kızılkan</em></h1>");
  });

  test("boş sertifikalar: bölüm çizilmez, numaralar kayar; yeni sertifika eklenince bölüm döner", async () => {
    await girisYap("yonetici");
    expect(numaralar(await profilHtml("betul"))).toContain("05 Sertifikalar &amp; Kurslar");
    const f = await formVerisi("betul");
    sil(f, "sayfa.sertifikalar.");
    expect(await hakkimdaKaydet("betul", f)).toEqual({ ok: true });
    expect((await oku("betul")).sayfa?.sertifikalar).toEqual([]);
    expect(numaralar(await profilHtml("betul"))).toEqual([
      "01 Özgeçmiş", "02 Eğitim", "03 İş Deneyimi", "04 Mesleki İlgi Alanları", "05 Yayınlar", "06 Yabancı Diller",
    ]);

    const g = await formVerisi("jehat");
    expect(numaralar(await profilHtml("jehat")).join()).not.toContain("Sertifikalar");
    g.set("sayfa.sertifikalar.0.ad", "Yeni Kurs");
    g.set("sayfa.sertifikalar.0.yil", "2030");
    expect(await hakkimdaKaydet("jehat", g)).toEqual({ ok: true });
    expect(numaralar(await profilHtml("jehat"))).toContain("05 Sertifikalar &amp; Kurslar");
    expect(await profilHtml("jehat")).toContain('<div class="crow"><span>Yeni Kurs</span><span class="y">2030</span></div>');
  });

  test("bio: yalnız <strong> kalır", async () => {
    await girisYap("yonetici");
    const f = await formVerisi("jehat");
    f.set("sayfa.bio", '<p class="x">Merhaba</p><script>alert(1)</script><em>eğik</em> <strong onclick="x">kalın</strong><a href="javascript:x">l</a>');
    expect(await hakkimdaKaydet("jehat", f)).toEqual({ ok: true });
    expect((await oku("jehat")).sayfa?.bio).toBe("Merhabaeğik <strong>kalın</strong>l");
    expect(await profilHtml("jehat")).toContain('<p class="bio">Merhabaeğik <strong>kalın</strong>l</p>');
  });

  test("satır sonları \\n olarak saklanır (tarayıcı CRLF gönderir)", async () => {
    await girisYap("yonetici");
    const f = await formVerisi("jehat");
    f.set("tanitim", "bir\r\niki\rüç");
    expect(await hakkimdaKaydet("jehat", f)).toEqual({ ok: true });
    expect((await oku("jehat")).tanitim).toBe("bir\niki\nüç");
  });
});

describe("hakkimdaKaydet: doğrulama", () => {
  const reddet = async (degis: (f: FormData) => void, beklenen: Record<string, string>) => {
    await girisYap("yonetici");
    const f = await formVerisi("betul");
    degis(f);
    expect(await hakkimdaKaydet("betul", f)).toEqual({ ok: false, hatalar: beklenen });
    expect(await oku("betul")).toEqual(betul); // hatalı kayıt hiçbir şeyi değiştirmez
    expect(revalidateTag).not.toHaveBeenCalled();
  };

  test.each(["javascript:alert(1)", " javascript:x", "//evil.com", "data:text/html,x", "www.x.com"])("yayın bağlantısı %j reddedilir", async (url) => {
    await reddet((f) => f.set("sayfa.yayinlar.0.url", url), { "sayfa.yayinlar.0.url": "Geçerli bir bağlantı girin (https://…)." });
  });

  test("güvenli yayın bağlantıları kabul edilir; boş bağlantı da", async () => {
    await girisYap("yonetici");
    for (const url of ["https://doi.org/x", "http://x.org", "/kaynak", ""]) {
      const f = await formVerisi("betul");
      f.set("sayfa.yayinlar.0.url", url);
      expect(await hakkimdaKaydet("betul", f)).toEqual({ ok: true });
      expect((await oku("betul")).sayfa?.yayinlar[0].url).toBe(url);
    }
  });

  test("zorunlu alanlar: sayfa başlığı; yarım doldurulmuş satırın ana alanı; tümüyle boş satır sessizce atılır", async () => {
    await reddet(
      (f) => {
        f.set("sayfa.baslik", " ");
        f.set("sayfa.deneyim.60.yer", "Yersiz rol");
        f.set("egitim.60.yil", "2020");
        f.set("sayfa.bilgiler.60.etiket", "Etiket");
        f.set("sayfa.sertifikalar.60.ad", "");
        f.set("sayfa.sertifikalar.60.yil", "");
      },
      {
        "sayfa.baslik": "Bu alan boş bırakılamaz.",
        "sayfa.deneyim.60.rol": "Bu alan boş bırakılamaz.",
        "egitim.60.baslik": "Bu alan boş bırakılamaz.",
        "sayfa.bilgiler.60.deger": "Bu alan boş bırakılamaz.",
      },
    );
  });

  test("uzunluk sınırları Türkçe alan hatası verir", async () => {
    await reddet(
      (f) => {
        f.set("tanitim", "a".repeat(2001));
        f.set("sayfa.lead", "a".repeat(2001));
        f.set("sayfa.bio", "a".repeat(5001));
        f.set("sayfa.rozet", "a".repeat(201));
        f.set("sayfa.seo.aciklama", "a".repeat(401));
        f.set("sayfa.deneyim.0.yer", "a".repeat(201));
        f.set("diller.1", "a".repeat(201));
        f.set("sayfa.yayinlar.0.url", `https://x.org/${"a".repeat(500)}`);
      },
      {
        tanitim: "En fazla 2000 karakter.",
        "sayfa.lead": "En fazla 2000 karakter.",
        "sayfa.bio": "En fazla 5000 karakter.",
        "sayfa.rozet": "En fazla 200 karakter.",
        "sayfa.seo.aciklama": "En fazla 400 karakter.",
        "sayfa.deneyim.0.yer": "En fazla 200 karakter.",
        "diller.1": "En fazla 200 karakter.",
        "sayfa.yayinlar.0.url": "En fazla 500 karakter.",
      },
    );
  });

  test("yinelenen kayıtlar (sayfa React anahtarı olarak kullanır) reddedilir", async () => {
    await reddet(
      (f) => {
        f.set("sayfa.sertifikalar.1.ad", f.get("sayfa.sertifikalar.0.ad") as string);
        f.set("sayfa.ilgi.liste.1", f.get("sayfa.ilgi.liste.0") as string);
        f.set("sayfa.diller.1", f.get("sayfa.diller.0") as string);
        f.set("sayfa.bilgiler.1.etiket", f.get("sayfa.bilgiler.0.etiket") as string);
        f.set("egitim.1.yil", f.get("egitim.0.yil") as string);
        f.set("egitim.1.baslik", f.get("egitim.0.baslik") as string);
      },
      {
        "sayfa.sertifikalar.1.ad": "Bu kayıt listede zaten var.",
        "sayfa.ilgi.liste.1": "Bu kayıt listede zaten var.",
        "sayfa.diller.1": "Bu kayıt listede zaten var.",
        "sayfa.bilgiler.1.etiket": "Bu kayıt listede zaten var.",
        "egitim.1.baslik": "Bu kayıt listede zaten var.",
      },
    );
  });
});
