import { afterEach, expect, test, vi } from "vitest";
import { dbHatasi } from "@/lib/panel/dbHata";

afterEach(() => vi.restoreAllMocks());

test("DATABASE_URL eksikliği (drizzle cause zincirinde) sabit metinle günlüğe yazılır; sorgu verisi sızmaz", () => {
  const gunluk = vi.spyOn(console, "error").mockImplementation(() => {});
  const e = new Error("Failed query: insert into talep ... params: gizli@b.com", { cause: new Error("DATABASE_URL tanımlı değil (web/.env.example'a bakın).") });
  expect(() => dbHatasi(e, "talepKaydet")).toThrow("talepKaydet: veritabanı hatası");
  expect(gunluk).toHaveBeenCalledExactlyOnceWith("talepKaydet: veritabanı hatası", "DATABASE_URL tanımlı değil");
});

test("diğer hatalarda yalnız cause.code yazılır", () => {
  const gunluk = vi.spyOn(console, "error").mockImplementation(() => {});
  expect(() => dbHatasi(new Error("params: gizli@b.com", { cause: { code: "ER_LOCK_DEADLOCK" } }), "x")).toThrow("x: veritabanı hatası");
  expect(gunluk).toHaveBeenCalledExactlyOnceWith("x: veritabanı hatası", "ER_LOCK_DEADLOCK");
});
