import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2";
import type { Pool } from "mysql2/promise";
import * as schema from "./schema";

// Next dev modülü yeniden yükleyince havuz çoğalmasın diye globalThis'te tutulur.
const g = globalThis as unknown as { __mysqlHavuz?: Pool };

/** Havuz ilk kullanımda kurulur: derleme (`next build`) DATABASE_URL olmadan da modülü içe aktarabilsin. */
function havuz(): Pool {
  g.__mysqlHavuz ??= (() => {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL tanımlı değil (web/.env.example'a bakın).");
    const p = mysql.createPool({ uri: url, connectionLimit: 10 });
    // drizzle timestamp'leri UTC okur/yazar; now() varsayılanı da UTC olsun
    p.on("connection", (c) => c.query("SET time_zone = '+00:00'"));
    return p.promise();
  })();
  return g.__mysqlHavuz;
}

// drizzle istemciden yalnız bu üçünü çağırır; havuz (ve DATABASE_URL denetimi) ilk sorguda kurulur, eksikse sorgu reddedilir.
const istemci = Object.fromEntries(
  (["query", "execute", "getConnection"] as const).map((ad) => [
    ad,
    async (...a: unknown[]) => {
      const p = havuz();
      return Reflect.apply(p[ad], p, a);
    },
  ]),
) as unknown as Pool;

export const db = drizzle(istemci, { schema, mode: "default", casing: "snake_case" });
