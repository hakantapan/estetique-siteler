// Kullanım (web/ içinden): npm run db:migrate
// drizzle/ klasöründeki bekleyen göçleri DATABASE_URL'deki veritabanına uygular; tekrar çalıştırmak güvenlidir.
// Üretim veritabanı utf8mb4_turkish_ci ile oluşturulmalı; 0000 göçü asla düzenlenmez, değişiklik yeni göç olarak eklenir.
import { existsSync } from "node:fs";
import path from "node:path";
import { drizzle } from "drizzle-orm/mysql2";
import { migrate } from "drizzle-orm/mysql2/migrator";
import { createConnection } from "mysql2/promise";

if (existsSync(".env")) process.loadEnvFile(); // web/.env (yoksa ortamdaki değişkenler)

// paket CJS; tsx üst düzey await desteklemez
async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL tanımlı değil (web/.env.example'a bakın).");
  const conn = await createConnection(url);
  try {
    await migrate(drizzle(conn), { migrationsFolder: path.join(__dirname, "..", "drizzle") });
  } finally {
    await conn.end();
  }
  console.log("Göçler uygulandı.");
}

main().then(
  () => process.exit(0),
  (e) => {
    console.error(e);
    process.exit(1);
  },
);
