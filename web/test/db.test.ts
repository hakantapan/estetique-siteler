import { sql } from "drizzle-orm";
import { expect, test } from "vitest";
import { db } from "@/db";
import { siteAyar, tedavi } from "@/db/schema";

const TABLOLAR = [
  "blog_kategori", "blog_yazi", "form_talep", "giris_deneme", "konu", "kullanici", "kullanici_site", "medya",
  "oturum", "ozgecmis", "site_ayar", "sss", "tedavi", "tedavi_kategori", "video",
];

test("testler test veritabanında koşar; 15 tablo migration ile kurulmuş", async () => {
  const [[{ ad }]] = (await db.execute(sql`select database() as ad`)) as unknown as [{ ad: string }[]];
  expect(ad).toMatch(/_test$/);

  const [satirlar] = (await db.execute(
    sql`select table_name as t from information_schema.tables where table_schema = database() and table_name <> '__drizzle_migrations' order by 1`,
  )) as unknown as [{ t: string }[]];
  expect(satirlar.map((r) => r.t)).toEqual(TABLOLAR);
});

test("jsonKolon: MariaDB'nin string JSON'u ayrıştırılır, nesne olduğu gibi; yazarken JSON.stringify", () => {
  expect(tedavi.detay.mapFromDriverValue('{"a":1}')).toEqual({ a: 1 });
  const nesne = { a: 1 };
  expect(siteAyar.veri.mapFromDriverValue(nesne)).toBe(nesne);
  expect(tedavi.detay.mapToDriverValue({ a: 1 })).toBe('{"a":1}');
});
