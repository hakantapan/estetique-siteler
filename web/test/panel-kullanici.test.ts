import { inspect } from "node:util";
import { eq, sql } from "drizzle-orm";
import { beforeEach, expect, test, vi } from "vitest";
import { db } from "@/db";
import { kullanici, kullaniciSite, oturum } from "@/db/schema";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { createSession, getSessionUser } from "@/lib/auth/session";
import { dbYaz } from "@/lib/panel/dbHata";
import { kullaniciEkle, kullaniciGuncelle, kullaniciSil, parolaSifirla } from "@/app/panel/(korumali)/kullanicilar/actions";
import { parolaDegistir } from "@/app/panel/(korumali)/hesap/actions";
import KullanicilarSayfasi from "@/app/panel/(korumali)/kullanicilar/page";
import KullaniciSayfasi from "@/app/panel/(korumali)/kullanicilar/[id]/page";

const ortam = vi.hoisted(() => ({ cerez: undefined as string | undefined }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => (ortam.cerez ? { value: ortam.cerez } : undefined) }),
  headers: async () => new Headers({ "x-site": "jehat" }),
}));
vi.mock("next/cache", () => ({ unstable_cache: (f: unknown) => f, revalidateTag: vi.fn() }));

const NOT_FOUND = "NEXT_HTTP_ERROR_FALLBACK;404";
const hata = async (f: () => Promise<unknown>) => {
  try {
    await f();
  } catch (e) {
    return (e as { digest?: string }).digest ?? String(e);
  }
  return "geçti";
};
const form = (alanlar: Record<string, string | string[]>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(alanlar)) for (const x of [v].flat()) f.append(k, x);
  return f;
};
const SON_YONETICI = "Sistemde en az bir yönetici kalmalı.";

// testler hızlı kalsın: oturum açılan kullanıcıların parolası önceden üretilmiş tek özet
const OZET = hashPassword("Gizli-parola-1");
async function kullaniciAc(eposta: string, rol: "yonetici" | "editor", siteler: ("jehat" | "betul" | "scarlet")[] = []) {
  const [r] = await db.insert(kullanici).values({ eposta, parolaHash: await OZET, rol }).$returningId();
  for (const site of siteler) await db.insert(kullaniciSite).values({ kullaniciId: r.id, site });
  return r.id;
}
const girisYap = async (id: number) => (ortam.cerez = await createSession(id));
const siteleri = async (id: number) =>
  (await db.select({ site: kullaniciSite.site }).from(kullaniciSite).where(eq(kullaniciSite.kullaniciId, id))).map((s) => s.site).sort();

beforeEach(async () => {
  for (const t of ["oturum", "kullanici_site", "giris_deneme", "kullanici"]) await db.execute(sql.raw(`delete from ${t}`));
  ortam.cerez = undefined;
});

test("editör kullanıcılar sayfalarını açamaz, action'ları çağıramaz (404)", async () => {
  const yon = await kullaniciAc("y@b.com", "yonetici");
  await girisYap(await kullaniciAc("e@b.com", "editor", ["jehat"]));
  expect(await hata(() => KullanicilarSayfasi())).toBe(NOT_FOUND);
  expect(await hata(() => KullaniciSayfasi({ params: Promise.resolve({ id: String(yon) }) } as never))).toBe(NOT_FOUND);
  expect(await hata(() => kullaniciEkle(form({ eposta: "x@b.com", parola: "1234567890", rol: "editor", siteler: "jehat" })))).toBe(NOT_FOUND);
  expect(await hata(() => kullaniciGuncelle(yon, form({ rol: "editor", siteler: "jehat" })))).toBe(NOT_FOUND);
  expect(await hata(() => parolaSifirla(yon, form({ parola: "1234567890" })))).toBe(NOT_FOUND);
  expect(await hata(() => kullaniciSil(yon))).toBe(NOT_FOUND);
  expect(await db.select().from(kullanici)).toHaveLength(2);
});

test("yönetici editör ekler: e-posta küçültülür, aynı e-posta reddedilir, geçici parola ≥ 10, site zorunlu", async () => {
  await girisYap(await kullaniciAc("y@b.com", "yonetici"));
  expect(await kullaniciEkle(form({ eposta: " Yeni@B.com ", parola: "Gecici-123", rol: "editor", siteler: ["betul", "scarlet"] }))).toEqual({ ok: true });
  const [k] = await db.select().from(kullanici).where(eq(kullanici.eposta, "yeni@b.com"));
  expect(k.rol).toBe("editor");
  expect(await verifyPassword("Gecici-123", k.parolaHash)).toBe(true);
  expect(await siteleri(k.id)).toEqual(["betul"]); // scarlet panel sitesi değil

  expect(await kullaniciEkle(form({ eposta: "YENI@b.com", parola: "Gecici-123", rol: "editor", siteler: "jehat" }))).toEqual({
    ok: false,
    hatalar: { eposta: "Bu e-posta zaten kayıtlı." },
  });
  const r = await kullaniciEkle(form({ eposta: "bozuk", parola: "kisa", rol: "patron" }));
  expect(r.ok).toBe(false);
  expect(Object.keys(!r.ok ? r.hatalar : {}).sort()).toEqual(["eposta", "parola", "rol"]);
  expect(await kullaniciEkle(form({ eposta: "e2@b.com", parola: "Gecici-123", rol: "editor" }))).toEqual({
    ok: false,
    hatalar: { siteler: "Editör için en az bir site seçin." },
  });
  expect(await db.select().from(kullanici)).toHaveLength(2);
});

test("düzenle: rol ve panel siteleri değişir, scarlet ataması korunur; sitesiz editör kaydedilmez", async () => {
  await girisYap(await kullaniciAc("y@b.com", "yonetici"));
  const e = await kullaniciAc("e@b.com", "editor", ["jehat", "scarlet"]);
  expect(await kullaniciGuncelle(e, form({ rol: "editor", siteler: "betul" }))).toEqual({ ok: true });
  expect(await siteleri(e)).toEqual(["scarlet", "betul"].sort());
  expect(await kullaniciGuncelle(e, form({ rol: "editor" }))).toEqual({ ok: false, hatalar: { siteler: "Editör için en az bir site seçin." } });
  expect(await kullaniciGuncelle(e, form({ rol: "yonetici" }))).toEqual({ ok: true });
  expect((await db.select().from(kullanici).where(eq(kullanici.id, e)))[0].rol).toBe("yonetici");
  expect(await kullaniciGuncelle(9999, form({ rol: "editor", siteler: "jehat" }))).toEqual({ ok: false, hatalar: { form: "Kullanıcı bulunamadı." } });
});

test("tek yönetici kendini silemez, editöre düşüremez; ikinci yönetici varken olur", async () => {
  const y = await kullaniciAc("y@b.com", "yonetici");
  await girisYap(y);
  expect(await kullaniciSil(y)).toEqual({ ok: false, hata: SON_YONETICI });
  expect(await kullaniciGuncelle(y, form({ rol: "editor", siteler: "jehat" }))).toEqual({ ok: false, hatalar: { form: SON_YONETICI } });
  expect((await db.select().from(kullanici))[0].rol).toBe("yonetici");

  const y2 = await kullaniciAc("y2@b.com", "yonetici");
  expect(await kullaniciGuncelle(y2, form({ rol: "editor", siteler: "jehat" }))).toEqual({ ok: true });
  expect(await kullaniciSil(y)).toEqual({ ok: false, hata: SON_YONETICI }); // y2 artık editör
  await kullaniciGuncelle(y2, form({ rol: "yonetici" }));
  expect(await kullaniciSil(y2)).toEqual({ ok: true });
});

test("parola sıfırlanınca o kullanıcının oturumları silinir; kısa parola reddedilir", async () => {
  await girisYap(await kullaniciAc("y@b.com", "yonetici"));
  const e = await kullaniciAc("e@b.com", "editor", ["jehat"]);
  await createSession(e);
  await createSession(e);
  expect(await parolaSifirla(e, form({ parola: "kisa" }))).toEqual({ ok: false, hatalar: { parola: "Parola en az 10 karakter olmalı." } });
  expect(await db.select().from(oturum).where(eq(oturum.kullaniciId, e))).toHaveLength(2);
  expect(await parolaSifirla(e, form({ parola: "Yeni-parola-9" }))).toEqual({ ok: true });
  expect(await db.select().from(oturum).where(eq(oturum.kullaniciId, e))).toEqual([]);
  const [k] = await db.select().from(kullanici).where(eq(kullanici.id, e));
  expect(await verifyPassword("Yeni-parola-9", k.parolaHash)).toBe(true);
  expect(k.parolaHash.startsWith("scrypt$131072$8$1$")).toBe(true);
});

test("silinen kullanıcının oturumu geçersiz; olmayan kullanıcı silinemez", async () => {
  await girisYap(await kullaniciAc("y@b.com", "yonetici"));
  const e = await kullaniciAc("e@b.com", "editor", ["jehat"]);
  const editorCerez = await createSession(e);
  expect(await kullaniciSil(e)).toEqual({ ok: true });
  expect(await kullaniciSil(e)).toEqual({ ok: false, hata: "Kullanıcı bulunamadı." });
  ortam.cerez = editorCerez;
  expect(await getSessionUser()).toBeNull();
});

test("liste ve düzenleme sayfası yöneticiye açılır; olmayan id 404", async () => {
  const y = await kullaniciAc("y@b.com", "yonetici");
  await girisYap(y);
  expect(await hata(() => KullanicilarSayfasi())).toBe("geçti");
  expect(await hata(() => KullaniciSayfasi({ params: Promise.resolve({ id: String(y) }) } as never))).toBe("geçti");
  expect(await hata(() => KullaniciSayfasi({ params: Promise.resolve({ id: "9999" }) } as never))).toBe(NOT_FOUND);
  expect(await hata(() => KullaniciSayfasi({ params: Promise.resolve({ id: "abc" }) } as never))).toBe(NOT_FOUND);
});

test("bilinmeyen DB hatası: günlüğe yalnız sabit metin + kod; fırlatılan hata parametre (e-posta, özet) taşımaz", async () => {
  const gizli = "gizli-kisi@ornek.com";
  const konsol = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    const e = await dbYaz("kullaniciEkle", () => db.execute(sql`select * from olmayan_tablo where eposta = ${gizli}`)).catch((x: unknown) => x);
    expect(e).toBeInstanceOf(Error);
    expect(inspect(e, { depth: 10 })).not.toContain(gizli);
    expect(konsol.mock.calls).toEqual([["kullaniciEkle: veritabanı hatası", "ER_NO_SUCH_TABLE"]]);
  } finally {
    konsol.mockRestore();
  }
  // bilinen kod: yinelenen e-posta alan hatası olur
  await kullaniciAc("var@b.com", "editor");
  expect(await dbYaz("x", () => db.insert(kullanici).values({ eposta: "var@b.com", parolaHash: "x", rol: "editor" }), { eposta: "Bu e-posta zaten kayıtlı." })).toEqual({
    ok: false,
    hatalar: { eposta: "Bu e-posta zaten kayıtlı." },
  });
});

test("editör kendi parolasını değiştirir: mevcut parola doğrulanır, bu oturum kalır, diğerleri kapanır", async () => {
  const id = await kullaniciAc("e@b.com", "editor", ["jehat"]);
  const baska = await createSession(id);
  const benim = await girisYap(id);
  const r = await parolaDegistir(form({ mevcut: "yanlis-parola", yeni: "Yeni-parola-12", tekrar: "Yeni-parola-12" }));
  expect(r).toEqual({ ok: false, hatalar: { mevcut: "Mevcut parola hatalı." } });
  const r2 = await parolaDegistir(form({ mevcut: "Gizli-parola-1", yeni: "kisa", tekrar: "baska" }));
  expect(Object.keys(!r2.ok ? r2.hatalar : {}).sort()).toEqual(["tekrar", "yeni"]);

  expect(await parolaDegistir(form({ mevcut: "Gizli-parola-1", yeni: "Yeni-parola-12", tekrar: "Yeni-parola-12" }))).toEqual({ ok: true });
  const [k] = await db.select().from(kullanici).where(eq(kullanici.id, id));
  expect(await verifyPassword("Yeni-parola-12", k.parolaHash)).toBe(true);
  expect(await getSessionUser()).not.toBeNull(); // bu tarayıcı açık kalır
  ortam.cerez = baska;
  expect(await getSessionUser()).toBeNull(); // diğer cihaz çıkar
  ortam.cerez = benim;
});

test("girişsiz parola değiştirme giriş sayfasına yönlenir", async () => {
  expect(await hata(() => parolaDegistir(form({ mevcut: "x", yeni: "1234567890", tekrar: "1234567890" })))).toMatch(/NEXT_REDIRECT.*\/panel\/giris/);
});
