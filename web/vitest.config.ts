import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

try {
  process.loadEnvFile(); // web/.env; yoksa (CI) ortamdaki değişkenler kullanılır
} catch {}

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    include: ["test/**/*.test.ts"],
    globalSetup: ["./test/global-setup.ts"],
    // `@/db` testlerde dev değil test veritabanına bağlanır
    env: { DATABASE_URL: process.env.DATABASE_URL_TEST ?? "" },
  },
});
