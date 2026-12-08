/**
 * Tek seferlik içerik düzeltmesi (Jehat, 2026-12-08, doktor geri bildirimi). Tekrar çalıştırılabilir: her adım
 * zaten yapılmışsa bir şey değiştirmez. Çalıştır: `npm run icerik` (DATABASE_URL gerekir).
 * ponytail: bir kerelik betik; panelden yapılabilecek işler, canlı DB'ye yalnız derleme sırasında erişilebildiği için burada.
 */
import { existsSync } from "node:fs";
import mysql from "mysql2/promise";

if (existsSync(".env")) process.loadEnvFile(); // web/.env (yoksa ortamdaki değişkenler)

const SITE = "jehat";
const GIZLE = [
  "ayak-bilegi-liposuction",
  "septorinoplasti",
  "yanak-estetigi",
  "dudak-estetigi",
  "kulak-estetigi",
  "makromasti",
  "mamoplasti",
  "botoks-ve-dolgu",
  "kirik-tedavisi",
];
const YENI: { kategori: string; ad: string; slug: string; yerine?: string }[] = [
  { kategori: "Medikal Estetik", ad: "Mezoterapi", slug: "mezoterapi" },
  { kategori: "Medikal Estetik", ad: "Somon DNA", slug: "somon-dna" },
  { kategori: "Medikal Estetik", ad: "Mineral Aşısı", slug: "mineral-asisi" },
  { kategori: "Medikal Estetik", ad: "Biyostimülan Uygulamaları", slug: "biyostimulan-uygulamalari" },
  { kategori: "Rekonstrüktif Cerrahi", ad: "Doku Defektlerinin Onarımı", slug: "doku-defektlerinin-onarimi", yerine: "kirik-tedavisi" },
];
const GIDI = { slug: "vaserle-gidi-estetigi", eski: "Vaserle Gıdı Estetiği", yeni: "Gıdı Liposuction" };
// Hakkımda: uzmanlık yılı 2018 → 2020; tanıtımın son cümlesi
const OZGECMIS: [RegExp, string][] = [
  [/2018/g, "2020"],
  [/ameliyat ediyorum/g, "hasta kabul ediyorum"],
];

const metin = (v: unknown) => (v == null ? null : typeof v === "string" ? v : JSON.stringify(v));

async function main() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL tanımlı değil");
  const c = await mysql.createConnection(process.env.DATABASE_URL);
  try {
    await c.beginTransaction();

    const [g] = await c.query<mysql.ResultSetHeader>(
      "update tedavi set yayinda=0, detay_yayinda=0, one_cikar=0, one_cikar_sira=null where site=? and slug in (?) and yayinda=1",
      [SITE, GIZLE],
    );
    console.log("gizlenen tedavi:", g.affectedRows);

    const [[gidi]] = await c.query<mysql.RowDataPacket[]>("select id, ad, seo_baslik, detay from tedavi where site=? and slug=?", [SITE, GIDI.slug]);
    if (gidi && gidi.ad !== GIDI.yeni) {
      const d = metin(gidi.detay)?.replaceAll(GIDI.eski, GIDI.yeni) ?? null;
      await c.query("update tedavi set ad=?, seo_baslik=?, detay=? where id=?", [
        GIDI.yeni,
        gidi.seo_baslik?.replaceAll(GIDI.eski, GIDI.yeni) ?? null,
        d,
        gidi.id,
      ]);
      console.log("gıdı adı değişti");
    }

    for (const y of YENI) {
      const [[var_]] = await c.query<mysql.RowDataPacket[]>("select id from tedavi where site=? and slug=?", [SITE, y.slug]);
      if (var_) continue;
      const [[k]] = await c.query<mysql.RowDataPacket[]>("select id from tedavi_kategori where site=? and ad=?", [SITE, y.kategori]);
      if (!k) throw new Error(`kategori yok: ${y.kategori}`);
      const [[yer]] = y.yerine
        ? await c.query<mysql.RowDataPacket[]>("select sira from tedavi where site=? and slug=?", [SITE, y.yerine])
        : [[undefined]];
      const [[son]] = await c.query<mysql.RowDataPacket[]>("select coalesce(max(sira),0)+1 s from tedavi where kategori_id=?", [k.id]);
      await c.query(
        "insert into tedavi (site, kategori_id, ad, slug, sira, one_cikar, yayinda, detay_yayinda) values (?,?,?,?,?,0,1,0)",
        [SITE, k.id, y.ad, y.slug, yer?.sira ?? son.s],
      );
      console.log("eklenen tedavi:", y.ad);
    }

    const [s] = await c.query<mysql.ResultSetHeader>("delete from sss where site=?", [SITE]);
    console.log("silinen SSS:", s.affectedRows);

    const [[o]] = await c.query<mysql.RowDataPacket[]>("select veri from ozgecmis where site=?", [SITE]);
    if (o) {
      const eski = metin(o.veri)!;
      const yeni = OZGECMIS.reduce((m, [a, b]) => m.replace(a, b), eski);
      if (yeni !== eski) {
        JSON.parse(yeni); // bozuk JSON yazılmasın
        await c.query("update ozgecmis set veri=? where site=?", [yeni, SITE]);
        console.log("hakkımda güncellendi");
      }
    }

    // Öne çıkan şeritteki "Rinoplasti · Septorinoplasti" → "Rinoplasti"
    const [[a]] = await c.query<mysql.RowDataPacket[]>("select veri from site_ayar where site=?", [SITE]);
    if (a) {
      const ayar = JSON.parse(metin(a.veri)!);
      let degisti = false;
      for (const k of ayar.oneCikan ?? []) {
        const yeni = k.alt.split(/\s*·\s*/).filter((p: string) => p !== "Septorinoplasti").join(" · ");
        if (yeni !== k.alt) (k.alt = yeni), (degisti = true);
      }
      if (degisti) {
        await c.query("update site_ayar set veri=? where site=?", [JSON.stringify(ayar), SITE]);
        console.log("öne çıkan şerit güncellendi");
      }
    }

    await c.commit();
  } catch (e) {
    await c.rollback();
    throw e;
  } finally {
    await c.end();
  }
}

main().catch((e) => {
  console.error("içerik betiği başarısız:", (e as Error).message);
  process.exit(1);
});
