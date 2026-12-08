import { inspect } from "node:util";
import { DrizzleQueryError, sql } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { POST } from "@/app/api/talep/route";
import { db } from "@/db";
import { formTalep } from "@/db/schema";
import { validateTalep } from "@/lib/form";

// getSiteKey x-site'ı next/headers'tan okur; testte proxy'nin yazdığı başlık taklit edilir
const baslik = vi.hoisted(() => ({ site: "jehat" }));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "x-site": baslik.site }) }));
// after(): istek kapsamı yok; geri çağrı hemen çalışır (bildirim/saklama panel-talep testlerinde)
vi.mock("next/server", async (o) => ({ ...(await o<typeof import("next/server")>()), after: (f: () => Promise<unknown>) => void f() }));

const iyi = { ad: "Ayşe Yılmaz", telefon: "0532 123 45 67", islem: "Rinoplasti", mesaj: "Bilgi", kvkk: true, riza: true, web: "" };

describe("validateTalep", () => {
  test("geçerli talep kabul edilir; alanlar kırpılır, boş isteğe bağlılar null olur", () => {
    expect(validateTalep(iyi).ok).toBe(true);
    expect(validateTalep({ ...iyi, ad: "  Ayşe  ", eposta: " ", islem: "", mesaj: "  " })).toEqual({
      ok: true,
      veri: { ad: "Ayşe", telefon: "0532 123 45 67", eposta: null, islem: null, mesaj: null, kvkkOnay: true },
    });
  });

  test("ad, telefon, KVKK ve mesaj hataları", () => {
    expect(validateTalep({ ...iyi, ad: " " })).toMatchObject({ ok: false, hatalar: { ad: "Adınızı yazın." } });
    expect(validateTalep({ ...iyi, telefon: "05ab" })).toMatchObject({ ok: false, hatalar: { telefon: "Geçerli bir telefon numarası yazın." } });
    expect(validateTalep({ ...iyi, kvkk: false })).toMatchObject({ ok: false, hatalar: { kvkk: "Devam etmek için KVKK metnini onaylayın." } });
    expect(validateTalep({ ...iyi, mesaj: "x".repeat(2001) })).toMatchObject({ ok: false, hatalar: { mesaj: "Mesaj en fazla 2000 karakter olabilir." } });
  });

  test("açık rıza yalnızca true kabul edilir", () => {
    for (const riza of [false, undefined, "true"]) {
      expect(validateTalep({ ...iyi, riza })).toEqual({ ok: false, hatalar: { riza: "Açık rıza onayı gerekli." } });
    }
  });

  test("honeypot dolu ise spam", () => {
    expect(validateTalep({ ...iyi, web: "http://spam" })).toEqual({ ok: false, spam: true });
  });

  test("telefon: ( ) + - boşluk atılır, 10-13 rakam gerekir", () => {
    expect(validateTalep({ ...iyi, telefon: "+90 (532) 123-45-67" }).ok).toBe(true);
    expect(validateTalep({ ...iyi, telefon: "123456789" }).ok).toBe(false);
    expect(validateTalep({ ...iyi, telefon: "12345678901234" }).ok).toBe(false);
    expect(validateTalep({ ...iyi, telefon: "" }).ok).toBe(false);
  });

  test("ad 100, işlem 120 karakteri aşamaz; geçersiz e-posta reddedilir", () => {
    expect(validateTalep({ ...iyi, ad: "a".repeat(101) })).toMatchObject({ ok: false, hatalar: { ad: expect.any(String) } });
    expect(validateTalep({ ...iyi, islem: "i".repeat(121) })).toMatchObject({ ok: false, hatalar: { islem: expect.any(String) } });
    expect(validateTalep({ ...iyi, eposta: "yanlis" })).toMatchObject({ ok: false, hatalar: { eposta: "Geçerli bir e-posta adresi yazın." } });
    expect(validateTalep({ ...iyi, eposta: "ayse@ornek.com" }).ok).toBe(true);
  });

  test("kvkk yalnızca true kabul edilir; nesne olmayan gövde geçersiz", () => {
    expect(validateTalep({ ...iyi, kvkk: "true" })).toMatchObject({ ok: false, hatalar: { kvkk: expect.any(String) } });
    expect(validateTalep({ ...iyi, kvkk: undefined })).toMatchObject({ ok: false, hatalar: { kvkk: expect.any(String) } });
    for (const v of [null, "x", 5, [iyi]]) expect(validateTalep(v)).toMatchObject({ ok: false, hatalar: { form: expect.any(String) } });
  });
});

describe("POST /api/talep", () => {
  let n = 0;
  // her istek ayrı IP'den gelir; hız sınırı süreç belleğinde tutulduğu için testler birbirini etkilemesin
  const gonder = (govde: unknown, ek: Record<string, string> = {}) =>
    POST(
      new Request("http://jehat.localhost:3000/api/talep", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": `10.0.0.${++n}`, ...ek },
        body: typeof govde === "string" ? govde : JSON.stringify(govde),
      }),
    );
  const kayitlar = () => db.select().from(formTalep);

  beforeEach(async () => {
    baslik.site = "jehat";
    await db.execute(sql`delete from form_talep`);
  });

  test("geçerli talep 201 döner ve siteyle birlikte yazılır", async () => {
    baslik.site = "betul";
    const r = await gonder({ ...iyi, ad: " Ayşe Yılmaz ", eposta: "" });
    expect(r.status).toBe(201);
    expect(await r.json()).toEqual({ ok: true });
    expect(await kayitlar()).toMatchObject([
      { site: "betul", ad: "Ayşe Yılmaz", telefon: "0532 123 45 67", eposta: null, islem: "Rinoplasti", mesaj: "Bilgi", kvkkOnay: true, okundu: false },
    ]);
  });

  test("KVKK işaretsizse 400 ve hata metni; kayıt yazılmaz", async () => {
    const r = await gonder({ ...iyi, kvkk: false });
    expect(r.status).toBe(400);
    expect(await r.json()).toEqual({ ok: false, hatalar: { kvkk: "Devam etmek için KVKK metnini onaylayın." } });
    expect(await kayitlar()).toEqual([]);
  });

  test("açık rıza yok ya da false: 400 ve hata metni; kayıt yazılmaz", async () => {
    // riza: undefined JSON'a hiç yazılmaz
    for (const govde of [{ ...iyi, riza: undefined }, { ...iyi, riza: false }]) {
      const r = await gonder(govde);
      expect(r.status).toBe(400);
      expect(await r.json()).toEqual({ ok: false, hatalar: { riza: "Açık rıza onayı gerekli." } });
    }
    expect(await kayitlar()).toEqual([]);
  });

  test("content-length sınırı aşan istek gövde okunmadan 400", async () => {
    const req = new Request("http://jehat.localhost:3000/api/talep", {
      method: "POST",
      headers: { "content-type": "application/json", "content-length": "20000", "x-forwarded-for": "10.6.6.6" },
      body: JSON.stringify(iyi),
    });
    const oku = vi.spyOn(req, "text");
    const r = await POST(req);
    expect(r.status).toBe(400);
    expect(oku).not.toHaveBeenCalled();
    expect(await kayitlar()).toEqual([]);
  });

  test("x-forwarded-for yokken sınır anahtarı x-real-ip", async () => {
    const istek = (ip: string) =>
      POST(new Request("http://jehat.localhost:3000/api/talep", { method: "POST", headers: { "content-type": "application/json", "x-real-ip": ip }, body: JSON.stringify(iyi) }));
    for (let i = 0; i < 5; i++) expect((await istek("10.5.5.5")).status).toBe(201);
    expect((await istek("10.5.5.5")).status).toBe(429);
    expect((await istek("10.5.5.6")).status).toBe(201);
  });

  test("honeypot dolu: 201 döner, yazılmaz, hız sınırına sayılmaz", async () => {
    const ip = { "x-forwarded-for": "10.9.9.9" };
    for (let i = 0; i < 6; i++) {
      const r = await gonder({ ...iyi, web: "http://spam" }, ip);
      expect(r.status).toBe(201);
      expect(await r.json()).toEqual({ ok: true });
    }
    expect(await kayitlar()).toEqual([]);
    expect((await gonder(iyi, ip)).status).toBe(201);
    expect(await kayitlar()).toHaveLength(1);
  });

  test("x-real-ip varken sahte x-forwarded-for sınırı atlatamaz", async () => {
    const istek = (sahte: string) => gonder(iyi, { "x-real-ip": "10.4.4.4", "x-forwarded-for": `${sahte}, 10.4.4.4` });
    for (let i = 0; i < 5; i++) expect((await istek(`9.9.9.${i}`)).status).toBe(201);
    expect((await istek("9.9.9.99")).status).toBe(429);
  });

  test("aynı IP'den 5 talepten sonra 429; x-real-ip yoksa sınır X-Forwarded-For'un ilk girdisine bağlı", async () => {
    for (let i = 0; i < 5; i++) expect((await gonder(iyi, { "x-forwarded-for": `10.8.8.8, 192.168.0.${i}` })).status).toBe(201);
    const r = await gonder(iyi, { "x-forwarded-for": "10.8.8.8, 192.168.0.99" });
    expect(r.status).toBe(429);
    expect(await r.json()).toEqual({ ok: false, hata: "Çok fazla talep gönderdiniz. Biraz sonra tekrar deneyin." });
    expect(await kayitlar()).toHaveLength(5);
    expect((await gonder(iyi, { "x-forwarded-for": "10.8.8.9" })).status).toBe(201);
  });

  test("doğrulama hataları hız sınırına sayılmaz", async () => {
    const ip = { "x-forwarded-for": "10.7.7.7" };
    for (let i = 0; i < 6; i++) expect((await gonder({ ...iyi, kvkk: false }, ip)).status).toBe(400);
    expect((await gonder(iyi, ip)).status).toBe(201);
  });

  describe("veritabanı yazımı başarısız olursa", () => {
    afterEach(() => vi.restoreAllMocks());

    test("500 JSON döner; günlüğe kişisel veri değil yalnızca sabit metin ve hata kodu yazılır", async () => {
      const veri = { ...iyi, ad: "Gizli Hasta Adi", telefon: "0555 000 11 22", eposta: "gizli@ornek.com", mesaj: "Mahrem mesaj metni" };
      // drizzle gerçek hatası gibi: mesajı ve params'ı bağlı değerlerin hepsini içerir
      const hata = new DrizzleQueryError(
        "insert into `form_talep` (`ad`, `telefon`, `eposta`, `mesaj`) values (?, ?, ?, ?)",
        [veri.ad, veri.telefon, veri.eposta, veri.mesaj],
        Object.assign(new Error("Connection lost"), { code: "ECONNRESET" }),
      );
      vi.spyOn(db, "insert").mockImplementation((() => ({ values: () => Promise.reject(hata) })) as unknown as typeof db.insert);
      const konsol = vi.spyOn(console, "error").mockImplementation(() => {});

      const r = await gonder(veri);
      expect(r.status).toBe(500);
      expect(await r.json()).toEqual({ ok: false, hata: "Talebiniz kaydedilemedi. Lütfen biraz sonra tekrar deneyin ya da bizi telefonla arayın." });
      expect(konsol).toHaveBeenCalledTimes(1);
      expect(konsol).toHaveBeenCalledWith(expect.any(String), "ECONNRESET");
      const gunluk = inspect(konsol.mock.calls, { depth: 10 });
      for (const deger of [veri.ad, veri.telefon, veri.eposta, veri.mesaj]) expect(gunluk).not.toContain(deger);
    });

    test("Error olmayan fırlatılan değer de 500 JSON döner", async () => {
      vi.spyOn(db, "insert").mockImplementation((() => ({ values: () => Promise.reject(null) })) as unknown as typeof db.insert);
      vi.spyOn(console, "error").mockImplementation(() => {});
      const r = await gonder(iyi);
      expect(r.status).toBe(500);
      expect(await r.json()).toMatchObject({ ok: false, hata: expect.any(String) });
    });
  });

  test("JSON olmayan, bozuk veya 10 KB'tan büyük gövde 400; kayıt yazılmaz", async () => {
    const hatali = { ok: false, hatalar: { form: expect.any(String) } };
    for (const r of [
      await gonder("ad=Ayse", { "content-type": "application/x-www-form-urlencoded" }),
      await gonder("{bozuk"),
      await gonder({ ...iyi, mesaj: "x".repeat(10 * 1024) }),
      await gonder("[]"),
    ]) {
      expect(r.status).toBe(400);
      expect(await r.json()).toMatchObject(hatali);
    }
    expect(await kayitlar()).toEqual([]);
  });
});
