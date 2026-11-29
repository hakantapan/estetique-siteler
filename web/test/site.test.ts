import { expect, test } from "vitest";
import { resolveSite } from "@/lib/site";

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
