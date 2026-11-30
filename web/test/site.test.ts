import { expect, test, vi } from "vitest";
import { getSiteKey, resolveSite } from "@/lib/site";

// getSiteKey x-site'ı next/headers'tan okur; testte proxy'nin yazdığı başlık taklit edilir
const baslik = vi.hoisted(() => ({ site: null as string | null }));
vi.mock("next/headers", () => ({ headers: async () => new Headers(baslik.site === null ? {} : { "x-site": baslik.site }) }));

test("alan adından siteyi çözer", () => {
  expect(resolveSite("opdrjehatkizilkan.com")).toBe("jehat");
  expect(resolveSite("WWW.DermatologBetulKizilkan.com:443")).toBe("betul");
  expect(resolveSite("scarletklinik.com")).toBe("scarlet");
});

test("<anahtar>.localhost geliştirme adresi", () => {
  expect(resolveSite("jehat.localhost:3000")).toBe("jehat");
});

test("bilinmeyen veya boş host null döner", () => {
  expect(resolveSite("example.com")).toBeNull();
  expect(resolveSite(null)).toBeNull();
});

test("prototype anahtarları site sayılmaz", () => {
  expect(resolveSite("constructor")).toBeNull();
  expect(resolveSite("__proto__")).toBeNull();
  expect(resolveSite("toString")).toBeNull();
});

test("SITE ortam değişkeni hostu geçersiz kılar; geçersiz değer null", () => {
  expect(resolveSite("example.com", "betul")).toBe("betul");
  expect(resolveSite("x", "yanlis")).toBeNull();
});

test("getSiteKey x-site başlığını okur; başlıksız ya da geçersizse 404 fırlatır", async () => {
  baslik.site = "betul";
  expect(await getSiteKey()).toBe("betul");
  for (const x of [null, "evil", "constructor"]) {
    baslik.site = x;
    await expect(getSiteKey()).rejects.toMatchObject({ digest: "NEXT_HTTP_ERROR_FALLBACK;404" });
  }
});
