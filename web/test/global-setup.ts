import { fileURLToPath } from "node:url";
import { drizzle } from "drizzle-orm/mysql2";
import { migrate } from "drizzle-orm/mysql2/migrator";
import { createConnection } from "mysql2/promise";

/** Test başlamadan test veritabanına migration'ları uygular. */
export default async function setup() {
  const url = process.env.DATABASE_URL_TEST;
  if (!url) throw new Error("DATABASE_URL_TEST tanımlı değil (web/.env.example'a bakın).");
  // testler tabloları boşaltabilir; yanlışlıkla dev/üretim veritabanına bağlanılmasın
  if (!new URL(url).pathname.endsWith("_test")) throw new Error("DATABASE_URL_TEST veritabanı adı _test ile bitmeli.");

  const conn = await createConnection(url);
  try {
    await migrate(drizzle(conn), { migrationsFolder: fileURLToPath(new URL("../drizzle", import.meta.url)) });
  } finally {
    await conn.end();
  }
}
