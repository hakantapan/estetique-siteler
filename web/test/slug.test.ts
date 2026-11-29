import { expect, test } from "vitest";
import { slugify } from "@/lib/slug";

test("Türkçe karakterli adlar slug olur", () => {
  expect(slugify("Göğüs Dikleştirme")).toBe("gogus-diklestirme");
  expect(slugify("İç Bacak Germe")).toBe("ic-bacak-germe");
  expect(slugify("Botoks & Dolgu")).toBe("botoks-dolgu");
  expect(slugify("  Vaser  Liposuction ")).toBe("vaser-liposuction");
});
