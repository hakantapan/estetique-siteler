import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2";
import * as schema from "./schema";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL tanımlı değil (web/.env.example'a bakın).");

// Next dev modülü yeniden yükleyince havuz çoğalmasın diye globalThis'te tutulur.
const g = globalThis as unknown as { __mysqlHavuz?: mysql.Pool };
g.__mysqlHavuz ??= (() => {
  const p = mysql.createPool({ uri: url, connectionLimit: 10 });
  // drizzle timestamp'leri UTC okur/yazar; now() varsayılanı da UTC olsun
  p.on("connection", (c) => c.query("SET time_zone = '+00:00'"));
  return p;
})();

export const db = drizzle(g.__mysqlHavuz.promise(), { schema, mode: "default", casing: "snake_case" });
