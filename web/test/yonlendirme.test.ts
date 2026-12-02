import { readFileSync } from "node:fs";
import { getPathMatch } from "next/dist/shared/lib/router/utils/path-match";
import { prepareDestination } from "next/dist/shared/lib/router/utils/prepare-destination";
import { afterEach, describe, expect, test, vi } from "vitest";
import nextConfig from "../next.config.mjs";

afterEach(() => vi.unstubAllEnvs());

// Next'in kendi eşleştiricisiyle: ilk eşleşen kural kazanır (sıra önemli)
async function yonlendir(yol: string) {
  for (const r of await nextConfig.redirects!()) {
    const params = getPathMatch(r.source, { removeUnnamedParams: true })(yol);
    if (params) {
      const { newUrl } = prepareDestination({ appendParamsToQuery: false, destination: r.destination, params, query: {} });
      return { hedef: newUrl, kalici: "permanent" in r ? r.permanent : undefined };
    }
  }
  return null;
}

describe("eski .html adresleri", () => {
  test.each([
    ["/burun-estetigi.html", "/tedaviler/burun-estetigi"],
    ["/akne-mezoterapisi.html", "/tedaviler/akne-mezoterapisi"],
    ["/hakkimda.html", "/hakkimda"],
    ["/doktor-jehat-kizilkan.html", "/hakkimda"],
    ["/doktor-betul-kizilkan.html", "/hakkimda"],
    ["/kvkk.html", "/kvkk"],
    ["/acik-riza.html", "/acik-riza"],
    ["/gizlilik.html", "/gizlilik"],
    ["/cerez-politikasi.html", "/cerez-politikasi"],
    ["/index.html", "/"],
    ["/hakkimizda.html", "/hakkimizda"],
  ])("%s → %s (kalıcı)", async (eski, yeni) => {
    expect(await yonlendir(eski)).toEqual({ hedef: yeni, kalici: true });
  });

  test("yeni adresler ve iç içe yollar yönlendirilmez", async () => {
    for (const yol of ["/", "/hakkimda", "/kvkk", "/tedaviler/burun-estetigi", "/panel", "/sitemap.xml", "/a/b.html", "/.html"]) {
      expect(await yonlendir(yol), yol).toBeNull();
    }
  });
});

describe("güvenlik başlıkları", () => {
  async function basliklar() {
    const kurallar = await nextConfig.headers!();
    expect(kurallar).toHaveLength(1);
    expect(kurallar[0].source).toBe("/:path*");
    return Object.fromEntries(kurallar[0].headers.map((h) => [h.key, h.value]));
  }

  test("X-Powered-By kapalı", () => expect(nextConfig.poweredByHeader).toBe(false));

  test("üretim: eski htaccess ile aynı değerler, HSTS var, unsafe-eval yok", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const h = await basliklar();
    const htaccess = readFileSync("../scripts/site-parts/htaccess.txt", "utf8");
    const eski = (ad: string) => new RegExp(`Header always set ${ad} "(.*)"`).exec(htaccess)![1];
    for (const ad of ["Strict-Transport-Security", "X-Content-Type-Options", "X-Frame-Options", "Referrer-Policy", "Permissions-Policy", "Cross-Origin-Opener-Policy", "Content-Security-Policy"]) {
      expect(h[ad], ad).toBe(eski(ad));
    }
    expect(h["Content-Security-Policy"]).not.toContain("unsafe-eval");
  });

  test("CSP: jsdelivr script/style'da, KVKK penceresi için aynı kökenli iframe", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const csp = (await basliklar())["Content-Security-Policy"];
    const yonerge = (ad: string) => csp.split("; ").find((d) => d.startsWith(`${ad} `))!;
    expect(yonerge("script-src")).toContain("https://cdn.jsdelivr.net");
    expect(yonerge("style-src")).toContain("https://cdn.jsdelivr.net");
    expect(yonerge("frame-src")).toBe("frame-src 'self'");
    expect(yonerge("frame-ancestors")).toBe("frame-ancestors 'self'");
  });

  test("geliştirme: script-src'ye 'unsafe-eval' eklenir, HSTS yok", async () => {
    vi.stubEnv("NODE_ENV", "development");
    const h = await basliklar();
    expect(h["Content-Security-Policy"].split("; ").find((d) => d.startsWith("script-src "))).toContain("'unsafe-eval'");
    expect(h).not.toHaveProperty("Strict-Transport-Security");
    expect(h["X-Frame-Options"]).toBe("SAMEORIGIN");
  });
});
