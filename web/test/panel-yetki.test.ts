import { sql } from "drizzle-orm";
import { beforeEach, expect, test, vi } from "vitest";
import { db } from "@/db";
import { kullanici, kullaniciSite } from "@/db/schema";
import { hashPassword } from "@/lib/auth/password";
import { createSession } from "@/lib/auth/session";
import { requireSite, requireYonetici } from "@/lib/panel/yetki";
import { menuOgeleri } from "@/components/panel/Menu";
import PanelSayfasi from "@/app/panel/(korumali)/page";

const ortam = vi.hoisted(() => ({ cerez: undefined as string | undefined, host: "jehat" as string | null }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => (ortam.cerez ? { value: ortam.cerez } : undefined) }),
  headers: async () => new Headers(ortam.host ? { "x-site": ortam.host } : {}),
}));

const hata = async (f: () => Promise<unknown>) => {
  try {
    await f();
  } catch (e) {
    return (e as { digest?: string }).digest ?? String(e);
  }
  return "geçti";
};
const YONLENDIR = (yol: string) => new RegExp(`^NEXT_REDIRECT;.*;${yol.replace(/\//g, "\\/")};`);
const NOT_FOUND = "NEXT_HTTP_ERROR_FALLBACK;404";

async function kullaniciAc(rol: "yonetici" | "editor", siteler: ("jehat" | "betul" | "scarlet")[]) {
  const [r] = await db.insert(kullanici).values({ eposta: `${rol}-${siteler.join("-")}@b.com`, parolaHash: await hashPassword("x"), rol }).$returningId();
  for (const site of siteler) await db.insert(kullaniciSite).values({ kullaniciId: r.id, site });
  ortam.cerez = await createSession(r.id);
}

beforeEach(async () => {
  for (const t of ["oturum", "kullanici_site", "giris_deneme", "kullanici"]) await db.execute(sql.raw(`delete from ${t}`));
  ortam.cerez = undefined;
  ortam.host = "jehat";
});

test("requireSite: oturumsuz girişe yönlenir", async () => {
  expect(await hata(() => requireSite("jehat"))).toMatch(YONLENDIR("/panel/giris"));
});

test("requireSite: scarlet ve bilinmeyen site 404; yönetici iki siteye de girer", async () => {
  await kullaniciAc("yonetici", []);
  expect(await hata(() => requireSite("scarlet"))).toBe(NOT_FOUND);
  expect(await hata(() => requireSite("yok"))).toBe(NOT_FOUND);
  expect((await requireSite("jehat")).site).toBe("jehat");
  expect((await requireSite("betul")).site).toBe("betul");
});

test("requireSite: yalnız betul'e atanmış editör jehat'a giremez", async () => {
  await kullaniciAc("editor", ["betul"]);
  expect(await hata(() => requireSite("jehat"))).toBe(NOT_FOUND);
  const r = await requireSite("betul");
  expect(r).toMatchObject({ site: "betul", kullanici: { rol: "editor", siteler: ["betul"] } });
});

test("requireYonetici: editör 404, yönetici geçer", async () => {
  await kullaniciAc("editor", ["jehat", "betul"]);
  expect(await hata(() => requireYonetici())).toBe(NOT_FOUND);
  await kullaniciAc("yonetici", []);
  expect((await requireYonetici()).rol).toBe("yonetici");
});

test("/panel izinli siteye yönlenir; isteğin alan adı tercih edilir, Scarlet alanından jehat", async () => {
  await kullaniciAc("yonetici", []);
  ortam.host = "betul";
  expect(await hata(() => PanelSayfasi())).toMatch(YONLENDIR("/panel/betul"));
  ortam.host = "scarlet";
  expect(await hata(() => PanelSayfasi())).toMatch(YONLENDIR("/panel/jehat"));
  await kullaniciAc("editor", ["betul"]);
  ortam.host = "jehat";
  expect(await hata(() => PanelSayfasi())).toMatch(YONLENDIR("/panel/betul"));
});

test("menü sırası; Kullanıcılar yalnız yöneticide", () => {
  const ad = (rol: "yonetici" | "editor") => menuOgeleri("betul", rol).map((m) => m.ad);
  expect(ad("yonetici")).toEqual([
    "Pano", "Tedaviler", "Blog", "SSS ve Konular", "Instagram", "Hakkımda", "Form talepleri", "Medya", "Site ayarları", "Kullanıcılar",
  ]);
  expect(ad("editor")).not.toContain("Kullanıcılar");
  expect(menuOgeleri("betul", "editor").map((m) => m.href)).toEqual([
    "/panel/betul", "/panel/betul/tedaviler", "/panel/betul/blog", "/panel/betul/sss", "/panel/betul/instagram", "/panel/betul/hakkimda",
    "/panel/betul/talepler", "/panel/betul/medya", "/panel/betul/ayarlar",
  ]);
});
