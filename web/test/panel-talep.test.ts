import { inspect } from "node:util";
import { eq, sql } from "drizzle-orm";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { POST } from "@/app/api/talep/route";
import { talepOkundu, talepSil } from "@/app/panel/(korumali)/[site]/talepler/actions";
import { GET as csvAl } from "@/app/panel/(korumali)/[site]/talepler/csv/route";
import TalepDetay from "@/app/panel/(korumali)/[site]/talepler/[id]/page";
import TaleplerSayfasi from "@/app/panel/(korumali)/[site]/talepler/page";
import { db } from "@/db";
import { formTalep, kullanici, kullaniciSite, siteAyar, type SiteAyar } from "@/db/schema";
import { hashPassword } from "@/lib/auth/password";
import { createSession } from "@/lib/auth/session";
import { eskiTalepleriSil } from "@/lib/talep-saklama";
import { seedSite } from "../scripts/seed";

const ortam = vi.hoisted(() => ({ cerez: undefined as string | undefined, site: "jehat" }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => (ortam.cerez ? { value: ortam.cerez } : undefined) }),
  headers: async () => new Headers({ "x-site": ortam.site }),
}));
vi.mock("next/cache", () => ({ unstable_cache: (f: unknown) => f, revalidateTag: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", async (o) => ({ ...(await o<typeof import("next/navigation")>()), useRouter: () => ({ refresh() {}, push() {}, replace() {} }) }));
const { refresh } = await import("next/cache");
// after(): geri çağrı hemen başlar, sözü saklanır; testler yanıttan sonra bekler
const sonra = vi.hoisted(() => [] as Promise<unknown>[]);
vi.mock("next/server", async (o) => ({ ...(await o<typeof import("next/server")>()), after: (f: () => Promise<unknown>) => void sonra.push(f()) }));
const posta = vi.hoisted(() => ({ gonder: vi.fn(), ayar: [] as unknown[] }));
vi.mock("nodemailer", () => ({
  default: { createTransport: (a: unknown) => (posta.ayar.push(a), { sendMail: posta.gonder }) },
}));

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

const ayOnce = (ay: number) => {
  const d = new Date();
  d.setMonth(d.getMonth() - ay);
  return d;
};
const talep = async (site: "jehat" | "betul", ad: string, olusturma = new Date(), ek: Partial<typeof formTalep.$inferInsert> = {}) =>
  (await db.insert(formTalep).values({ site, ad, telefon: "05321234567", kvkkOnay: true, olusturma, ...ek }).$returningId())[0].id;
const adlar = async (site: string) => (await db.select({ ad: formTalep.ad }).from(formTalep).where(eq(formTalep.site, site as "jehat"))).map((r) => r.ad).sort();
const params = (site: string) => Promise.resolve({ site });
const liste = async (site: string, ara: Record<string, string> = {}) =>
  renderToStaticMarkup(await TaleplerSayfasi({ params: params(site), searchParams: Promise.resolve(ara) } as never));

let ayarYedek: SiteAyar;
beforeAll(async () => {
  await seedSite("jehat", "../jehat-kizilkan/index.html");
  await seedSite("betul", "../betul-kizilkan/index.html");
  ayarYedek = (await db.select().from(siteAyar).where(eq(siteAyar.site, "jehat")))[0].veri;
});
afterAll(async () => {
  await db.update(siteAyar).set({ veri: ayarYedek }).where(eq(siteAyar.site, "jehat"));
  await db.execute(sql`delete from form_talep`);
});

beforeEach(async () => {
  for (const t of ["oturum", "kullanici_site", "giris_deneme", "kullanici", "form_talep"]) await db.execute(sql.raw(`delete from ${t}`));
  ortam.cerez = undefined;
  ortam.site = "jehat";
  posta.gonder.mockReset();
  vi.mocked(refresh).mockClear();
  posta.ayar.length = 0;
  vi.unstubAllEnvs();
});

describe("saklama süresi", () => {
  test("süresi geçen talep silinir, süresi içindeki kalır; başka sitenin eski talebine dokunulmaz", async () => {
    expect(ayarYedek.talepSaklamaAy).toBe(12);
    await talep("jehat", "eski", ayOnce(13));
    await talep("jehat", "yeni", ayOnce(11));
    await talep("betul", "betul-eski", ayOnce(13));
    expect(await eskiTalepleriSil("jehat")).toBe(1);
    expect(await adlar("jehat")).toEqual(["yeni"]);
    expect(await adlar("betul")).toEqual(["betul-eski"]);
  });

  test("liste sayfası açılınca eski talepler silinir", async () => {
    await girisYap("yonetici");
    await talep("jehat", "eski", ayOnce(13));
    await liste("jehat");
    expect(await adlar("jehat")).toEqual([]);
  });
});

describe("talepler listesi", () => {
  test("yeni → eski sıralı; Okunmamış filtresi yalnız okunmamışları gösterir; başka site görünmez", async () => {
    await girisYap("editor", ["jehat"]);
    await talep("jehat", "Birinci Kişi", ayOnce(2), { okundu: true });
    await talep("jehat", "İkinci Kişi", ayOnce(1));
    await talep("betul", "Betül Hastası");
    const h = await liste("jehat");
    expect(h.indexOf("İkinci Kişi")).toBeGreaterThan(-1);
    expect(h.indexOf("İkinci Kişi")).toBeLessThan(h.indexOf("Birinci Kişi"));
    expect(h).not.toContain("Betül Hastası");
    const o = await liste("jehat", { filtre: "okunmamis" });
    expect(o).toContain("İkinci Kişi");
    expect(o).not.toContain("Birinci Kişi");
  });

  test("editör başka sitenin listesini açamaz (404)", async () => {
    await girisYap("editor", ["jehat"]);
    expect(await hata(() => liste("betul"))).toBe(NOT_FOUND);
  });

  test("okundu işaretleme ve geri alma; başka sitenin talebi değişmez", async () => {
    await girisYap("editor", ["jehat"]);
    const id = await talep("jehat", "A");
    const bid = await talep("betul", "B");
    await talepOkundu("jehat", id, true);
    expect((await db.select().from(formTalep).where(eq(formTalep.id, id)))[0].okundu).toBe(true);
    await talepOkundu("jehat", id, false);
    expect((await db.select().from(formTalep).where(eq(formTalep.id, id)))[0].okundu).toBe(false);
    await talepOkundu("jehat", bid, true);
    expect((await db.select().from(formTalep).where(eq(formTalep.id, bid)))[0].okundu).toBe(false);
    expect(await hata(() => talepOkundu("betul", bid, true))).toBe(NOT_FOUND);
  });

  test("silme: liste onaylı Sil düğmesi gösterir; yalnız kendi sitesinin talebi silinir", async () => {
    await girisYap("editor", ["jehat"]);
    const id = await talep("jehat", "Silinecek Kişi");
    const bid = await talep("betul", "Kalacak Kişi");
    expect(await liste("jehat")).toContain("Silinecek Kişi: sil");
    expect(await talepSil("jehat", bid)).toEqual({ ok: false, hata: "Talep bulunamadı." });
    expect(await hata(() => talepSil("betul", bid))).toBe(NOT_FOUND);
    expect(await talepSil("jehat", id)).toEqual({ ok: true });
    expect(await adlar("jehat")).toEqual([]);
    expect(await adlar("betul")).toEqual(["Kalacak Kişi"]);
  });
});

describe("talep detayı", () => {
  test("açılınca okundu olur; alanlar görünür; başka sitenin talebi 404", async () => {
    await girisYap("editor", ["jehat"]);
    const id = await talep("jehat", "Detay Kişi", new Date(), { mesaj: "Merhaba doktor", islem: "Rinoplasti", eposta: "d@ornek.com" });
    const bid = await talep("betul", "B");
    const h = renderToStaticMarkup(await TalepDetay({ params: Promise.resolve({ site: "jehat", id: String(id) }) } as never));
    for (const s of ["Detay Kişi", "Merhaba doktor", "Rinoplasti", "d@ornek.com", "05321234567"]) expect(h).toContain(s);
    expect((await db.select().from(formTalep).where(eq(formTalep.id, id)))[0].okundu).toBe(true);
    expect(await hata(async () => TalepDetay({ params: Promise.resolve({ site: "jehat", id: String(bid) }) } as never))).toBe(NOT_FOUND);
    expect(await hata(async () => TalepDetay({ params: Promise.resolve({ site: "jehat", id: "abc" }) } as never))).toBe(NOT_FOUND);
  });
  test("detaydan 'Okunmadı yap': okundu false kalır, listeye yönlenir (detay yeniden açılıp okundu yapmaz)", async () => {
    await girisYap("editor", ["jehat"]);
    const id = await talep("jehat", "Geri Alınan");
    const detay = async () => renderToStaticMarkup(await TalepDetay({ params: Promise.resolve({ site: "jehat", id: String(id) }) } as never));
    expect(await detay()).toContain("Okunmadı yap");
    expect((await db.select().from(formTalep).where(eq(formTalep.id, id)))[0].okundu).toBe(true);
    // sayfadaki bağlamayla aynı: talepOkundu.bind(null, site, id, false, true)
    expect(await hata(() => talepOkundu.bind(null, "jehat", id, false, true)())).toMatch(/^NEXT_REDIRECT;[^;]*;\/panel\/jehat\/talepler;/);
    expect((await db.select().from(formTalep).where(eq(formTalep.id, id)))[0].okundu).toBe(false);
    expect(vi.mocked(refresh)).not.toHaveBeenCalled();
  });
});

describe("CSV", () => {
  const al = (site: string) => csvAl(new Request(`http://localhost/panel/${site}/talepler/csv`), { params: params(site) } as never);

  test("BOM, başlık, ; ayraç, tırnaklı hücreler, formül enjeksiyonu önlenir; başka site yok", async () => {
    await girisYap("editor", ["jehat"]);
    await talep("jehat", "=1+1", new Date(), { mesaj: 'a "b"; c', islem: "+90", eposta: "@x" });
    await talep("jehat", "-x");
    await talep("betul", "Betül Hastası");
    const r = await al("jehat");
    expect(r.status).toBe(200);
    expect(r.headers.get("content-type")).toBe("text/csv; charset=utf-8");
    expect(r.headers.get("content-disposition")).toMatch(/^attachment; filename="talepler-jehat-\d{4}-\d{2}-\d{2}\.csv"$/);
    const bayt = new Uint8Array(await r.clone().arrayBuffer());
    expect([...bayt.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    const metin = new TextDecoder("utf-8", { ignoreBOM: true }).decode(bayt).slice(1);
    const satirlar = metin.split("\r\n");
    expect(satirlar[0]).toBe("Tarih;Ad;Telefon;E-posta;İşlem;Mesaj;Okundu");
    expect(metin).toContain(`"'=1+1";"05321234567";"'@x";"'+90";"a ""b""; c";"Hayır"`);
    expect(metin).toContain(`"'-x"`);
    expect(metin).not.toContain("Betül Hastası");
  });

  test("editör başka sitenin CSV'sini alamaz (404); oturumsuz giriş sayfasına yönlendirilir", async () => {
    await girisYap("editor", ["jehat"]);
    expect(await hata(() => al("betul"))).toBe(NOT_FOUND);
    ortam.cerez = undefined;
    expect(await hata(() => al("jehat"))).toMatch(/^NEXT_REDIRECT;.*\/panel\/giris/);
  });
});

describe("bildirim", () => {
  const iyi = { ad: "Gizli Hasta", telefon: "0532 123 45 67", eposta: "gizli@ornek.com", islem: "Rinoplasti", mesaj: "Mahrem mesaj", kvkk: true, riza: true, web: "" };
  let n = 0;
  const istek = () =>
    POST(new Request("http://jehat.localhost/api/talep", { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": `10.9.0.${++n}` }, body: JSON.stringify(iyi) }));
  const gonder = async () => {
    const r = await istek();
    await Promise.all(sonra.splice(0));
    return r;
  };
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    sonra.length = 0;
  });

  test("bildirim yanıttan sonra (after) gönderilir: SMTP askıda kalsa da 201 hemen döner; zaman aşımları 10 sn", async () => {
    vi.stubEnv("SMTP_HOST", "smtp.ornek.com");
    vi.stubEnv("SMTP_FROM", "panel@ornek.com");
    posta.gonder.mockReturnValue(new Promise(() => {})); // hiç bitmeyen SMTP
    expect((await istek()).status).toBe(201);
    expect(sonra).toHaveLength(1);
    await vi.waitFor(() => expect(posta.gonder).toHaveBeenCalledTimes(1));
    expect(posta.ayar[0]).toMatchObject({ connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 10_000 });
  });

  test("SMTP_FROM ve SMTP_USER yokken gönderim denenmez", async () => {
    vi.stubEnv("SMTP_HOST", "smtp.ornek.com");
    vi.stubEnv("SMTP_FROM", "");
    vi.stubEnv("SMTP_USER", "");
    expect((await gonder()).status).toBe(201);
    expect(posta.gonder).not.toHaveBeenCalled();
  });

  test("SMTP_HOST yokken 201 ve gönderim denenmez", async () => {
    vi.stubEnv("SMTP_HOST", "");
    expect((await gonder()).status).toBe(201);
    expect(posta.gonder).not.toHaveBeenCalled();
    expect(await adlar("jehat")).toEqual(["Gizli Hasta"]);
  });

  test("SMTP_HOST varken site e-postası + bildirim listesine gönderilir; konu ve gövde doğru", async () => {
    vi.stubEnv("SMTP_HOST", "smtp.ornek.com");
    vi.stubEnv("SMTP_FROM", "panel@ornek.com");
    await db.update(siteAyar).set({ veri: { ...ayarYedek, bildirimEpostalari: ["a@ornek.com", "b@ornek.com"] } }).where(eq(siteAyar.site, "jehat"));
    try {
      expect((await gonder()).status).toBe(201);
    } finally {
      await db.update(siteAyar).set({ veri: ayarYedek }).where(eq(siteAyar.site, "jehat"));
    }
    expect(posta.ayar[0]).toMatchObject({ host: "smtp.ornek.com" });
    expect(posta.gonder).toHaveBeenCalledTimes(1);
    const m = posta.gonder.mock.calls[0][0];
    expect(m.to).toEqual([ayarYedek.eposta, "a@ornek.com", "b@ornek.com"]);
    expect(m.from).toBe("panel@ornek.com");
    expect(m.subject).toBe(`Yeni form talebi — ${ayarYedek.ad}`);
    for (const s of ["Gizli Hasta", "0532 123 45 67", "gizli@ornek.com", "Rinoplasti", "Mahrem mesaj"]) expect(m.text).toContain(s);
    const [{ id }] = await db.select({ id: formTalep.id }).from(formTalep);
    expect(m.text).toContain(`https://opdrjehatkizilkan.com/panel/jehat/talepler/${id}`);
  });

  test("taşıyıcı hata fırlatırsa yine 201; console.error yalnız sabit metinle", async () => {
    vi.stubEnv("SMTP_HOST", "smtp.ornek.com");
    vi.stubEnv("SMTP_FROM", "panel@ornek.com");
    posta.gonder.mockRejectedValue(Object.assign(new Error(`Mesaj reddedildi: ${iyi.ad} ${iyi.eposta}`), { code: "EENVELOPE" }));
    const konsol = vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await gonder()).status).toBe(201);
    expect(posta.gonder).toHaveBeenCalledTimes(1);
    expect(konsol).toHaveBeenCalledTimes(1);
    expect(konsol.mock.calls[0]).toEqual(["talep bildirimi gönderilemedi"]);
    const gunluk = inspect(konsol.mock.calls, { depth: 10 });
    for (const d of [iyi.ad, iyi.eposta, iyi.telefon, iyi.mesaj]) expect(gunluk).not.toContain(d);
    expect(await adlar("jehat")).toEqual(["Gizli Hasta"]);
  });

  test("/api/talep başarılı kayıttan sonra eski talepleri siler", async () => {
    vi.stubEnv("SMTP_HOST", "");
    await talep("jehat", "eski", ayOnce(13));
    expect((await gonder()).status).toBe(201);
    expect(await adlar("jehat")).toEqual(["Gizli Hasta"]);
  });

  test("scarlet: kaydedilir, saklama/bildirim çalışmaz (R1)", async () => {
    vi.stubEnv("SMTP_HOST", "smtp.ornek.com");
    ortam.site = "scarlet";
    expect((await gonder()).status).toBe(201);
    expect(posta.gonder).not.toHaveBeenCalled();
    expect(await adlar("scarlet")).toEqual(["Gizli Hasta"]);
  });
});
