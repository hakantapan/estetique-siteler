import { describe, expect, it } from "vitest";
import { basHarf, kisaZaman } from "@/app/panel/(korumali)/[site]/talepler/zaman";

describe("talep kısa zaman", () => {
  const simdi = new Date("2026-12-03T10:00:00Z"); // İstanbul 13:00
  it("bugün, dün ve daha eski", () => {
    expect(kisaZaman(new Date("2026-12-03T06:30:00Z"), simdi)).toBe("Bugün 09:30");
    expect(kisaZaman(new Date("2026-12-02T20:15:00Z"), simdi)).toBe("Dün 23:15");
    expect(kisaZaman(new Date("2026-11-28T10:00:00Z"), simdi)).toBe("28 Kas");
  });
  it("İstanbul gece yarısı sınırı", () => {
    expect(kisaZaman(new Date("2026-12-02T21:30:00Z"), simdi)).toBe("Bugün 00:30");
  });
  it("baş harf", () => {
    expect(basHarf(" ilknur")).toBe("İ");
    expect(basHarf("")).toBe("?");
  });
});
