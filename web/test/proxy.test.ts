import { eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import { db } from "@/db";
import { siteAyar, type SiteAyar } from "@/db/schema";
import { bakimOnbellekTemizle } from "@/lib/bakim";
import { proxy } from "@/proxy";
import { seedSite } from "../scripts/seed";

let eski: SiteAyar;
beforeAll(async () => {
  await seedSite("jehat", "../jehat-kizilkan/index.html");
  [{ veri: eski }] = await db.select().from(siteAyar).where(eq(siteAyar.site, "jehat"));
});
afterAll(async () => {
  await db.update(siteAyar).set({ veri: eski }).where(eq(siteAyar.site, "jehat"));
});
beforeEach(() => bakimOnbellekTemizle());

const bakim = (deger: boolean) => db.update(siteAyar).set({ veri: { ...eski, bakim: deger } }).where(eq(siteAyar.site, "jehat"));
const istek = (yol: string, headers: Record<string, string> = {}) =>
  proxy(new NextRequest(`http://jehat.localhost:3000${yol}`, { headers: { host: "jehat.localhost:3000", ...headers } }));

test("bakımdaki site: muaf olmayan yol /bakim'e 503 ile yazılır, muaf yol geçer", async () => {
  await bakim(true);
  for (const yol of ["/", "/tedaviler/x", "/api/talep"]) {
    const r = await istek(yol);
    expect(r.status).toBe(503);
    expect(r.headers.get("retry-after")).toBe("3600");
    expect(r.headers.get("x-middleware-rewrite")).toBe("http://jehat.localhost:3000/bakim");
  }
  for (const yol of ["/kvkk", "/panel/giris"]) {
    const r = await istek(yol);
    expect(r.status).not.toBe(503);
    expect(r.headers.get("x-middleware-rewrite")).toBeNull();
  }
});

test("bakımda olmayan site geçer", async () => {
  await bakim(false);
  const r = await istek("/");
  expect(r.status).toBe(200);
  expect(r.headers.get("x-middleware-next")).toBe("1");
});

test("istemcinin x-site başlığı host'tan çözülen siteyle ezilir", async () => {
  await bakim(false);
  const r = await istek("/", { "x-site": "betul" });
  expect(r.headers.get("x-middleware-request-x-site")).toBe("jehat");
});

test("bakım yazımında da yönlendirilen isteğe çözülen site yazılır, sahte x-site ezilir", async () => {
  await bakim(true);
  const r = await istek("/", { "x-site": "betul" });
  expect(r.status).toBe(503);
  expect(r.headers.get("x-middleware-rewrite")).toBe("http://jehat.localhost:3000/bakim");
  expect(r.headers.get("x-middleware-request-x-site")).toBe("jehat");
});

test("Scarlet (site_ayar kaydı yok) bakımda", async () => {
  const r = await proxy(new NextRequest("http://scarlet.localhost:3000/", { headers: { host: "scarlet.localhost:3000" } }));
  expect(r.status).toBe(503);
  expect(r.headers.get("x-middleware-rewrite")).toBe("http://scarlet.localhost:3000/bakim");
});
