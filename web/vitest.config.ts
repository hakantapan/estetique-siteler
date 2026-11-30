import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

try {
  process.loadEnvFile(); // web/.env; yoksa (CI) ortamdaki değişkenler kullanılır
} catch (e) {
  if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e; // yalnız "dosya yok" yutulur; okunamayan/bozuk .env testi durdurur
}

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    include: ["test/**/*.test.{ts,tsx}"],
    fileParallelism: false, // testler aynı test veritabanını paylaşır; tohumlama (sil + ekle) eşzamanlı çalışınca kilitlenir
    globalSetup: ["./test/global-setup.ts"],
    // `@/db` testlerde dev değil test veritabanına bağlanır
    env: { DATABASE_URL: process.env.DATABASE_URL_TEST ?? "" },
  },
});
