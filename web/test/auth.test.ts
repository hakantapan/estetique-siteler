import { sql } from "drizzle-orm";
import { NextRequest } from "next/server";
import { beforeEach, expect, test, vi } from "vitest";
import { db } from "@/db";
import { girisDeneme, kullanici, kullaniciSite, oturum } from "@/db/schema";
import { login } from "@/lib/auth/login";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { createSession, getSessionUser, requireUser } from "@/lib/auth/session";
import { proxy } from "@/proxy";

// getSessionUser çerezi next/headers'tan okur; testte sahte çerez deposu
const cerez = vi.hoisted(() => ({ deger: undefined as string | undefined }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => (cerez.deger ? { value: cerez.deger } : undefined) }),
}));

let kullaniciId: number;

beforeEach(async () => {
  for (const t of ["oturum", "kullanici_site", "giris_deneme", "kullanici"]) await db.execute(sql.raw(`delete from ${t}`));
  const [r] = await db.insert(kullanici).values({ eposta: "a@b.com", parolaHash: await hashPassword("Gizli-123"), rol: "editor" }).$returningId();
  kullaniciId = r.id;
  await db.insert(kullaniciSite).values({ kullaniciId, site: "jehat" });
  cerez.deger = undefined;
});

test("parola özeti doğrulanır, düz metni içermez", async () => {
  const h = await hashPassword("Gizli-123");
  expect(await verifyPassword("Gizli-123", h)).toBe(true);
  expect(await verifyPassword("gizli-123", h)).toBe(false);
  expect(h).not.toContain("Gizli-123");
  expect(h).toMatch(/^scrypt\$[0-9a-f]+\$[0-9a-f]+$/);
  expect(await verifyPassword("x", "bozuk")).toBe(false);
});

test("giriş: e-posta kırpılır/küçültülür, 5 hatada kilit, olmayan kullanıcı aynı yanıt", async () => {
  expect((await login("a@b.com", "yanlis")).ok).toBe(false);
  expect((await login("A@B.com ", "Gizli-123")).ok).toBe(true);
  for (let i = 0; i < 5; i++) await login("a@b.com", "yanlis");
  expect(await login("a@b.com", "Gizli-123")).toEqual({ ok: false, hata: "kilitli" });
  expect(await login("yok@b.com", "x")).toEqual({ ok: false, hata: "gecersiz" });
});

test("başarılı giriş o e-postanın denemelerini siler; olmayan kullanıcı da deneme kaydı bırakır", async () => {
  await login("a@b.com", "yanlis");
  await login("yok@b.com", "x");
  const r = await login("a@b.com", "Gizli-123");
  expect(r.ok).toBe(true);
  const kalan = await db.select({ eposta: girisDeneme.eposta }).from(girisDeneme);
  expect(kalan).toEqual([{ eposta: "yok@b.com" }]);
});

test("oturum çerezden kullanıcıyı verir; süresi geçmiş veya bilinmeyen oturum null", async () => {
  expect(await getSessionUser()).toBeNull();
  const id = await createSession(kullaniciId);
  expect(id).toMatch(/^[0-9a-f]{64}$/);
  cerez.deger = id;
  expect(await getSessionUser()).toEqual({ id: kullaniciId, rol: "editor", siteler: ["jehat"] });

  await db.update(oturum).set({ bitis: new Date(Date.now() - 1000) });
  expect(await getSessionUser()).toBeNull();
  cerez.deger = "yok";
  expect(await getSessionUser()).toBeNull();
});

test("requireUser: geçerli oturum yoksa /panel/giris'e yönlendirir, varsa kullanıcıyı döner", async () => {
  const yonlendirme = async () => {
    try {
      await requireUser();
    } catch (e) {
      return (e as { digest?: string }).digest; // NEXT_REDIRECT;replace;/panel/giris;307;
    }
    return "yönlendirmedi";
  };
  expect(await yonlendirme()).toMatch(/^NEXT_REDIRECT;.*;\/panel\/giris;/);
  cerez.deger = "sahte";
  expect(await yonlendirme()).toMatch(/^NEXT_REDIRECT;.*;\/panel\/giris;/);

  cerez.deger = await createSession(kullaniciId);
  expect(await requireUser()).toEqual({ id: kullaniciId, rol: "editor", siteler: ["jehat"] });
});

test("proxy: çerezsiz /panel girişe yönlenir; giriş sayfası ve çerezli istek geçer", async () => {
  const istek = (yol: string, cerezli = false) =>
    proxy(new NextRequest(`http://jehat.localhost:3000${yol}`, { headers: { host: "jehat.localhost:3000", ...(cerezli && { cookie: "oturum=abc" }) } }));

  for (const yol of ["/panel", "/panel/tedaviler"]) {
    const r = await istek(yol);
    expect(r.status).toBe(307);
    expect(r.headers.get("location")).toBe("http://jehat.localhost:3000/panel/giris");
  }
  expect((await istek("/panel/giris")).headers.get("location")).toBeNull();
  expect((await istek("/panel", true)).headers.get("location")).toBeNull();
  expect((await istek("/panelx")).headers.get("location")).toBeNull();
});
