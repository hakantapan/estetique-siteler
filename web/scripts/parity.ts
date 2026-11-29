// Kullanım (web/ içinden; eski statik sunucu :8080, `npm run dev` :3000 açıkken):
//   npx tsx scripts/parity.ts [jehat|betul ...]
// Eski statik ana sayfa ile yeni Next sayfasını karşılaştırır: (a) görünür metin, belge sırasıyla;
// (b) her bağlantı href'i, görsel src'si ve alt/aria-label/title. Eski adresler yeni rotalara çevrilerek kıyaslanır.
import { get } from "node:http";
import * as cheerio from "cheerio";
import type { AnyNode } from "domhandler"; // cheerio bağımlılığı

const ESKI = process.env.ESKI ?? "http://localhost:8080";
const YENI = process.env.YENI ?? "http://127.0.0.1:3000";
const KLASOR = { jehat: "jehat-kizilkan", betul: "betul-kizilkan" } as const;
type Site = keyof typeof KLASOR;

// fetch Host başlığını yok sayar; yeni site Host ile seçildiği için node:http
function getir(url: string, host?: string) {
  return new Promise<string>((ok, hata) => {
    get(url, { headers: host ? { host } : {} }, (r) => {
      let d = "";
      r.setEncoding("utf8").on("data", (c) => (d += c)).on("end", () => (r.statusCode === 200 ? ok(d) : hata(new Error(`${url}: ${r.statusCode}`))));
    }).on("error", hata);
  });
}

/** Eski göreli adresleri yeni rotalara çevirir (bilinçli eşleme, fark sayılmaz). */
function cevir(site: Site, v: string) {
  return v
    .replace(/^\.\.\/doktor-[\w-]+\.html$/, "/hakkimda")
    .replace(/^img\//, `/img/${site}/`)
    .replace(/^([\w-]+)\.html(#.*)?$/, "/tedaviler/$1$2");
}

function ozet($: cheerio.CheerioAPI, site: Site | null) {
  $("script, style, noscript, template").remove();
  const metin: string[] = [];
  const nitelik: string[] = [];
  const c = (v: string) => (site ? cevir(site, v) : v);
  // <head> sırası görünümü etkilemez (React bağlantıları kendisi taşır): sıralanmış kıyaslanır
  const bas = [`title ${$("head title").text()}`, `description ${$('meta[name="description"]').attr("content") ?? ""}`];
  $("head link[href]").each((_, e) => {
    const rel = $(e).attr("rel") ?? "";
    if (/stylesheet|icon|preconnect/.test(rel) && !$(e).attr("href")!.startsWith("/_next/")) bas.push(`link[${rel}] ${$(e).attr("href")}`);
  });
  nitelik.push(...bas.sort());
  // React bitişik metinleri <!-- --> ile ayırır; ekranda tek metindir, birleştirilir
  let tampon = "";
  const bosalt = () => {
    const t = tampon.replace(/\s+/g, " ").trim();
    if (t) metin.push(t);
    tampon = "";
  };
  const gez = (el: AnyNode) => {
    if (el.type === "text") return void (tampon += (el as unknown as { data: string }).data);
    if (el.type !== "tag") return;
    bosalt();
    const $e = $(el);
    for (const a of ["href", "src", "alt", "aria-label", "title"]) {
      const v = $e.attr(a);
      // <use href="#cp1"> çizimlerin iç kimlikleri; numaralandırma farklı olabilir
      if (v === undefined || (el.tagName === "use" && a === "href")) continue;
      nitelik.push(`<${el.tagName}> ${a}=${a === "href" || a === "src" ? c(v) : v}`);
    }
    $e.contents().each((_, k) => gez(k));
    bosalt();
  };
  $("body").contents().each((_, k) => gez(k));
  bosalt();
  return { metin, nitelik };
}

/** LCS tabanlı satır farkı: yalnızca - / + satırları döner. */
function fark(a: string[], b: string[]) {
  const n = a.length, m = b.length;
  const L = Array.from({ length: n + 1 }, () => new Int32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const out: string[] = [];
  let i = 0, j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && a[i] === b[j]) {
      i++;
      j++;
    }
    else if (j < m && (i === n || L[i][j + 1] >= L[i + 1][j])) out.push(`+ ${b[j++]}`);
    else out.push(`- ${a[i++]}`);
  }
  return out;
}

async function main() {
  const siteler = (process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(KLASOR)) as Site[];
  let toplam = 0;
  for (const site of siteler) {
    const eski = ozet(cheerio.load(await getir(`${ESKI}/${KLASOR[site]}/`)), site);
    const yeni = ozet(cheerio.load(await getir(`${YENI}/`, `${site}.localhost:3000`)), null);
    for (const k of ["metin", "nitelik"] as const) {
      const f = fark(eski[k], yeni[k]);
      toplam += f.length;
      console.log(`\n=== ${site} ${k}: ${f.length ? f.length + " fark (- eski, + yeni)" : "aynı"}`);
      f.forEach((x) => console.log("  " + x));
    }
  }
  process.exitCode = toplam ? 1 : 0;
}

main().catch((e) => {
  console.error(e);
  process.exit(2);
});
