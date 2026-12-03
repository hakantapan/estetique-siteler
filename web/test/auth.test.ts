import { createHash, scryptSync } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { NextRequest } from "next/server";
import { beforeEach, expect, test, vi } from "vitest";
import { db } from "@/db";
import { girisDeneme, kullanici, kullaniciSite, oturum } from "@/db/schema";
import { login } from "@/lib/auth/login";
import { hashPassword, sirayla, verifyPassword } from "@/lib/auth/password";
import { createSession, getSessionUser, requireUser } from "@/lib/auth/session";
import { proxy } from "@/proxy";
import { cikisYap } from "@/app/panel/giris/actions";
import GirisSayfasi from "@/app/panel/giris/page";

// getSessionUser çerezi next/headers'tan okur; testte sahte çerez deposu
const cerez = vi.hoisted(() => ({ deger: undefined as string | undefined, silindi: false }));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: () => (cerez.deger ? { value: cerez.deger } : undefined),
    delete: () => {
      cerez.silindi = true;
    },
  }),
}));
const yonlendirme = async (f: () => Promise<unknown>) => {
  try {
    await f();
  } catch (e) {
    return (e as { digest?: string }).digest; // NEXT_REDIRECT;replace;/panel/giris;307;
  }
  return "yönlendirmedi";
};

let kullaniciId: number;

beforeEach(async () => {
  for (const t of ["oturum", "kullanici_site", "giris_deneme", "kullanici"]) await db.execute(sql.raw(`delete from ${t}`));
  const [r] = await db.insert(kullanici).values({ eposta: "a@b.com", parolaHash: await hashPassword("Gizli-123"), rol: "editor" }).$returningId();
  kullaniciId = r.id;
  await db.insert(kullaniciSite).values({ kullaniciId, site: "jehat" });
  cerez.deger = undefined;
  cerez.silindi = false;
});

test("parola özeti doğrulanır, düz metni içermez", async () => {
  const h = await hashPassword("Gizli-123");
  expect(await verifyPassword("Gizli-123", h)).toBe(true);
  expect(await verifyPassword("gizli-123", h)).toBe(false);
  expect(h).not.toContain("Gizli-123");
  expect(h).toMatch(/^scrypt\$131072\$8\$1\$[0-9a-f]{32}\$[0-9a-f]{128}$/);
  expect(await verifyPassword("x", "bozuk")).toBe(false);
  expect(await verifyPassword("x", "scrypt$abc$8$1$00$00")).toBe(false);
});

test("eski biçimli scrypt$<tuz>$<özet> (Node varsayılanları N=16384, r=8, p=1) doğrulanır", async () => {
  const tuz = Buffer.from("00112233445566778899aabbccddeeff", "hex");
  const eski = `scrypt$${tuz.toString("hex")}$${scryptSync("Gizli-123", tuz, 64).toString("hex")}`;
  expect(await verifyPassword("Gizli-123", eski)).toBe(true);
  expect(await verifyPassword("gizli-123", eski)).toBe(false);
});

test("giriş: e-posta kırpılır/küçültülür, 5 hatada kilit, olmayan kullanıcı aynı yanıt", async () => {
  expect((await login("a@b.com", "yanlis", "10.1.0.1")).ok).toBe(false);
  expect((await login("A@B.com ", "Gizli-123", "10.1.0.1")).ok).toBe(true);
  for (let i = 0; i < 5; i++) await login("a@b.com", "yanlis", "10.1.0.1");
  expect(await login("a@b.com", "Gizli-123", "10.1.0.1")).toEqual({ ok: false, hata: "kilitli" });
  expect(await login("yok@b.com", "x", "10.1.0.1")).toEqual({ ok: false, hata: "gecersiz" });
});

test("başarılı giriş o e-postanın denemelerini siler; olmayan kullanıcı da deneme kaydı bırakır", async () => {
  await login("a@b.com", "yanlis", "10.1.0.1");
  await login("yok@b.com", "x", "10.1.0.1");
  const r = await login("a@b.com", "Gizli-123", "10.1.0.1");
  expect(r.ok).toBe(true);
  const kalan = await db.select({ eposta: girisDeneme.eposta }).from(girisDeneme);
  expect(kalan).toEqual([{ eposta: "yok@b.com" }]);
});

test("giriş: IP başına 15 dakikada 20 deneme; 21.si scrypt ve DB'ye gitmeden kilitli (rastgele e-postalar da sayılır)", async () => {
  for (let i = 0; i < 20; i++) expect(await login(`rastgele${i}@b.com`, "x", "10.2.0.1")).toEqual({ ok: false, hata: "gecersiz" });
  const once = Date.now();
  expect(await login("a@b.com", "Gizli-123", "10.2.0.1")).toEqual({ ok: false, hata: "kilitli" });
  expect(Date.now() - once).toBeLessThan(100);
  expect(await db.select().from(girisDeneme)).toHaveLength(20);
  expect((await login("a@b.com", "Gizli-123", "10.2.0.2")).ok).toBe(true); // başka IP etkilenmez
}, 60_000);

test("scrypt aynı anda en fazla 2 iş; kuyruktakiler sırayla çalışır, hata yeri boşaltır", async () => {
  let calisan = 0, enCok = 0;
  const bitir: (() => void)[] = [];
  const is = (hata = false) => () =>
    new Promise<number>((ok, red) => {
      enCok = Math.max(enCok, ++calisan);
      bitir.push(() => (calisan--, hata ? red(new Error("x")) : ok(1)));
    });
  const sozler = [sirayla(is(true)), ...Array.from({ length: 5 }, () => sirayla(is()))];
  const ilk = sozler[0].catch(() => "hata");
  for (let i = 0; i < 6; i++) {
    await vi.waitFor(() => expect(bitir.length).toBeGreaterThan(0));
    expect(calisan).toBeLessThanOrEqual(2);
    bitir.shift()!();
  }
  expect(await ilk).toBe("hata");
  expect(await Promise.all(sozler.slice(1))).toEqual([1, 1, 1, 1, 1]);
  expect(enCok).toBe(2);
});

test("oturum çerezden kullanıcıyı verir; süresi geçmiş veya bilinmeyen oturum null", async () => {
  expect(await getSessionUser()).toBeNull();
  const id = await createSession(kullaniciId);
  expect(id).toMatch(/^[0-9a-f]{64}$/);
  cerez.deger = id;
  expect(await getSessionUser()).toEqual({ id: kullaniciId, eposta: "a@b.com", rol: "editor", siteler: ["jehat"] });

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
  expect(await requireUser()).toEqual({ id: kullaniciId, eposta: "a@b.com", rol: "editor", siteler: ["jehat"] });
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

test("oturum DB'de sha256(çerez) olarak saklanır; düz kimlikli eski oturum geçersiz", async () => {
  const id = await createSession(kullaniciId);
  const [o] = await db.select({ id: oturum.id }).from(oturum);
  expect(o.id).not.toBe(id);
  expect(o.id).toBe(createHash("sha256").update(id).digest("hex"));
  expect(o.id).toHaveLength(64);

  const duz = "a".repeat(64);
  await db.insert(oturum).values({ id: duz, kullaniciId, bitis: new Date(Date.now() + 60_000) });
  cerez.deger = duz;
  expect(await getSessionUser()).toBeNull();
});

test("giriş yapmış kullanıcı /panel/giris'ten /panel'e yönlenir; oturumsuz sayfa açılır", async () => {
  expect(await yonlendirme(() => GirisSayfasi())).toBe("yönlendirmedi");
  cerez.deger = await createSession(kullaniciId);
  expect(await yonlendirme(() => GirisSayfasi())).toMatch(/^NEXT_REDIRECT;.*;\/panel;/);
});

test("çıkış: oturumu siler; geçersiz oturumla da çerezi siler ve girişe yönlenir", async () => {
  cerez.deger = await createSession(kullaniciId);
  expect(await yonlendirme(() => cikisYap())).toMatch(/^NEXT_REDIRECT;.*;\/panel\/giris;/);
  expect(cerez.silindi).toBe(true);
  expect(await db.select().from(oturum).where(eq(oturum.kullaniciId, kullaniciId))).toEqual([]);

  cerez.silindi = false;
  cerez.deger = "gecersiz";
  expect(await yonlendirme(() => cikisYap())).toMatch(/^NEXT_REDIRECT;.*;\/panel\/giris;/);
  expect(cerez.silindi).toBe(true);
});
