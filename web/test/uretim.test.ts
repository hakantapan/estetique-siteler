import { spawnSync } from "node:child_process";
import { mkdir, mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { eq, sql } from "drizzle-orm";
import { renderToStaticMarkup } from "react-dom/server";
import sharp from "sharp";
import { afterAll, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { POST as medyaPost } from "@/app/api/panel/medya/route";
import { POST as temizlikPost } from "@/app/api/temizlik/route";
import Bakim, { generateMetadata } from "@/app/bakim/page";
import { db } from "@/db";
import { formTalep, girisDeneme, kullanici, kullaniciSite, medya, oturum, sss } from "@/db/schema";
import { hashPassword } from "@/lib/auth/password";
import { createSession } from "@/lib/auth/session";
import { seedSite } from "../scripts/seed";

const ortam = vi.hoisted(() => ({ cerez: undefined as string | undefined }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => (ortam.cerez ? { value: ortam.cerez } : undefined) }),
  headers: async () => new Headers({ "x-site": "jehat" }),
}));
vi.mock("next/cache", () => ({ unstable_cache: (f: unknown) => f, revalidateTag: vi.fn() }));
// bakım sayfası testi: DB kapalı ve önbellek soğuk
vi.mock("@/data/doktor", async (o) => ({ ...(await o<typeof import("@/data/doktor")>()), getDoktorSayfa: () => Promise.reject(new Error("db kapalı")) }));

const WEB = fileURLToPath(new URL("..", import.meta.url));
let kok: string;
const dosyalar = async () => (await readdir(kok, { recursive: true, withFileTypes: true })).filter((d) => d.isFile());
const png = async () => new File([await sharp({ create: { width: 40, height: 30, channels: 3, background: "#a33" } }).png().toBuffer()], "a.png", { type: "image/png" });

async function girisYap(rol: "yonetici" | "editor", siteler: ("jehat" | "betul")[] = []) {
  const [r] = await db.insert(kullanici).values({ eposta: `${rol}-${siteler.join("-")}@b.com`, parolaHash: await hashPassword("x"), rol }).$returningId();
  for (const site of siteler) await db.insert(kullaniciSite).values({ kullaniciId: r.id, site });
  ortam.cerez = await createSession(r.id);
  return r.id;
}

beforeAll(async () => {
  kok = await mkdtemp(join(tmpdir(), "uretim-test-"));
  process.env.UPLOAD_DIR = kok;
  delete process.env.MEDIA_BASE_URL;
  await seedSite("jehat", "../jehat-kizilkan/index.html");
});
afterAll(async () => {
  await db.delete(medya);
  await db.delete(formTalep);
  await rm(kok, { recursive: true, force: true });
});
beforeEach(async () => {
  for (const t of ["oturum", "kullanici_site", "giris_deneme", "kullanici", "medya", "form_talep"]) await db.execute(sql.raw(`delete from ${t}`));
  await rm(kok, { recursive: true, force: true });
  await mkdir(kok);
  ortam.cerez = undefined;
  vi.unstubAllEnvs();
});

test("@/db: DATABASE_URL yokken içe aktarma hata vermez; ilk sorguda hata verir", async () => {
  const g = globalThis as { __mysqlHavuz?: unknown };
  const havuz = g.__mysqlHavuz;
  const url = process.env.DATABASE_URL;
  delete g.__mysqlHavuz;
  delete process.env.DATABASE_URL;
  vi.resetModules();
  try {
    const { db: tembel } = await import("@/db");
    const { oturum: tablo } = await import("@/db/schema");
    const e = await tembel.select().from(tablo).then(() => null, (x: Error) => x);
    expect(e).toBeInstanceOf(Error); // drizzle sorgu hatasını sarar; asıl neden cause'ta
    expect(String(e?.cause)).toContain("DATABASE_URL tanımlı değil");
  } finally {
    process.env.DATABASE_URL = url;
    g.__mysqlHavuz = havuz;
    vi.resetModules();
  }
});

describe("POST /api/panel/medya", () => {
  const iste = (site: string | null, f: FormData | null, basliklar: Record<string, string> = {}) =>
    medyaPost(new Request(`http://x/api/panel/medya${site === null ? "" : `?site=${site}`}`, { method: "POST", body: f, headers: basliklar }));

  test("oturumsuz 401; atanmamış editör, Scarlet ve site parametresiz 404; iz yok", async () => {
    const f = new FormData();
    f.set("dosya", await png());
    expect((await iste("jehat", f)).status).toBe(401);
    await girisYap("editor", ["betul"]);
    expect((await iste("jehat", f)).status).toBe(404);
    expect((await iste("scarlet", f)).status).toBe(404);
    expect((await iste(null, f)).status).toBe(404);
    expect(await db.select().from(medya)).toEqual([]);
    expect(await dosyalar()).toEqual([]);
  });

  test("Content-Length 9 MB ise gövde okunmadan 413; diske ve tabloya iz yok", async () => {
    await girisYap("editor", ["jehat"]);
    const f = new FormData();
    f.set("dosya", await png());
    const res = await iste("jehat", f, { "content-length": String(9 * 1024 * 1024) });
    expect(res.status).toBe(413);
    expect(await res.json()).toEqual({ ok: false, hata: "Dosya çok büyük (en fazla 8 MB)." });
    expect(await db.select().from(medya)).toEqual([]);
    expect(await dosyalar()).toEqual([]);
  });

  test("geçerli PNG 200 ve medya satırı; dosya alanı yoksa 400", async () => {
    await girisYap("editor", ["jehat"]);
    const f = new FormData();
    f.set("dosya", await png());
    const res = await iste("jehat", f);
    expect(res.status).toBe(200);
    const r = await res.json();
    const [k] = await db.select().from(medya);
    expect(r).toEqual({ ok: true, medya: { id: k.id, url: `/uploads/${k.dosya}` } });
    expect(k).toMatchObject({ site: "jehat", mime: "image/webp" });
    expect(await dosyalar()).toHaveLength(1);

    const bos = await iste("jehat", new FormData());
    expect(bos.status).toBe(400);
    expect(await bos.json()).toEqual({ ok: false, hata: "Bir dosya seçin." });
    const metin = new FormData();
    metin.set("dosya", new File(["merhaba"], "a.png", { type: "image/png" }));
    expect((await iste("jehat", metin)).status).toBe(400); // görsel değil
    expect(await db.select().from(medya)).toHaveLength(1);
  });
});

describe("POST /api/temizlik", () => {
  const iste = (baslik?: string) => temizlikPost(new Request("http://x/api/temizlik", { method: "POST", headers: baslik ? { authorization: baslik } : {} }));
  const ayOnce = (ay: number) => {
    const d = new Date();
    d.setMonth(d.getMonth() - ay);
    return d;
  };
  const gunOnce = (gun: number) => new Date(Date.now() - gun * 86_400_000);

  test("anahtarsız, yanlış anahtarlı ve ortamda anahtar yokken 401; hiçbir şey silinmez", async () => {
    const id = await girisYap("yonetici");
    await db.insert(oturum).values({ id: "e".repeat(64), kullaniciId: id, bitis: gunOnce(1) });
    vi.stubEnv("TEMIZLIK_ANAHTARI", "dogru-anahtar");
    expect((await iste()).status).toBe(401);
    expect((await iste("Bearer yanlis")).status).toBe(401);
    expect((await iste("dogru-anahtar")).status).toBe(401); // Bearer öneki şart
    vi.stubEnv("TEMIZLIK_ANAHTARI", "");
    expect((await iste("Bearer ")).status).toBe(401);
    expect((await iste("Bearer undefined")).status).toBe(401);
    expect(await db.select().from(oturum)).toHaveLength(2);
  });

  test("doğru anahtar: eski talep, süresi geçmiş oturum ve eski giriş denemesi silinir; yenileri kalır", async () => {
    const id = await girisYap("yonetici"); // geçerli oturum
    await db.insert(oturum).values({ id: "e".repeat(64), kullaniciId: id, bitis: gunOnce(1) });
    await db.insert(girisDeneme).values([
      { eposta: "a@b.com", zaman: gunOnce(2) },
      { eposta: "b@b.com", zaman: new Date() },
    ]);
    const t = { site: "jehat" as const, telefon: "05321234567", kvkkOnay: true };
    await db.insert(formTalep).values([
      { ...t, ad: "eski", olusturma: ayOnce(13) },
      { ...t, ad: "yeni", olusturma: ayOnce(1) },
    ]);
    vi.stubEnv("TEMIZLIK_ANAHTARI", "dogru-anahtar");

    const res = await iste("Bearer dogru-anahtar");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, talep: 1, oturum: 1, deneme: 1 });
    expect((await db.select({ ad: formTalep.ad }).from(formTalep)).map((x) => x.ad)).toEqual(["yeni"]);
    expect((await db.select().from(oturum)).map((x) => x.id)).not.toContain("e".repeat(64));
    expect(await db.select().from(oturum)).toHaveLength(1);
    expect((await db.select().from(girisDeneme)).map((x) => x.eposta)).toEqual(["b@b.com"]);
  });
});

test("seed: NODE_ENV=production ve --force yokken 1 ile çıkar, veritabanı değişmez", async () => {
  await db.insert(sss).values({ site: "jehat", soru: "uretim-testi-isareti", cevap: "x" }); // seed çalışsa bu satırı silerdi
  try {
    const r = spawnSync(join(WEB, "node_modules/.bin/tsx"), ["scripts/seed.ts"], {
      cwd: WEB,
      env: { ...process.env, NODE_ENV: "production" },
      encoding: "utf8",
    });
    expect(r.status).toBe(1);
    expect(r.stderr).toContain("--force");
    expect(await db.select().from(sss).where(eq(sss.soru, "uretim-testi-isareti"))).toHaveLength(1);
  } finally {
    await db.delete(sss).where(eq(sss.soru, "uretim-testi-isareti"));
  }
}, 30_000);

describe("bakım sayfası", () => {
  test("DB hatasında (önbellek soğuk) çökmez; sade metin çizer", async () => {
    const hata = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      expect(await generateMetadata()).toMatchObject({ title: "Sitemiz kısa bir bakımda", robots: { index: false } });
      const html = renderToStaticMarkup(await Bakim());
      expect(html).toContain("Sitemiz kısa bir bakımda");
      expect(html).not.toContain("Randevu Al");
    } finally {
      hata.mockRestore();
    }
  });
});
