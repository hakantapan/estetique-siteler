import { randomBytes } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { and, eq, or, sql } from "drizzle-orm";
import sharp, { type Metadata, type OutputInfo } from "sharp";
import { db } from "@/db";
import { dbHatasi } from "@/lib/panel/dbHata";
import { blogYazi, medya, siteAyar, tedavi, video } from "@/db/schema";
import type { PanelSite } from "@/lib/panel/yetki";

export const MEDYA_MAKS_BAYT = 8 * 1024 * 1024;
const IZINLI = new Set(["jpeg", "png", "webp"]); // sharp meta verisindeki biçim adları
const UZUN_KENAR = 2000;
const MAKS_PIKSEL = 50_000_000; // sıkıştırma bombası: tek renkli 16383² PNG < 8 MB ama açılınca ~800 MB bellek

export type MedyaSonuc = { ok: true; medya: { id: number; url: string } } | { ok: false; hata: string };

/**
 * Ortam çağrı anında okunur (testler geçici klasör verir). Derleme klasörü dışında olmalı.
 * Üretimde göreli UPLOAD_DIR (ör. hPanel'in açmadığı `~/…`) uygulama klasörüne çözülür ve yayında silinir: sabit metinli hata.
 */
export const yuklemeKoku = () => {
  const dizin = process.env.UPLOAD_DIR;
  if (process.env.NODE_ENV === "production" && dizin && !path.isAbsolute(dizin)) throw new Error("UPLOAD_DIR mutlak yol olmalı");
  return path.resolve(/*turbopackIgnore: true*/ dizin || "uploads");
};

export const medyaUrl = (dosya: string): string => `${(process.env.MEDIA_BASE_URL || "/uploads").replace(/\/+$/, "")}/${dosya}`;

/**
 * /uploads/<yol> parçalarını yükleme kökü altındaki mutlak yola çevirir; geçersizse null.
 * Yalnız [\w-] parçalar ve son parçada .webp kabul edilir; ayrıca çözülen yolun kökün altında kaldığı denetlenir.
 */
export function medyaDosyaYolu(parcalar: string[]): string | null {
  if (!parcalar.length || !parcalar.every((p, i) => (i === parcalar.length - 1 ? /^[\w-]+\.webp$/ : /^[\w-]+$/).test(p))) return null;
  const kok = yuklemeKoku();
  const tam = path.resolve(kok, ...parcalar);
  return tam.startsWith(kok + path.sep) ? tam : null;
}

/**
 * Yüklenen görseli doğrular, WebP'ye çevirip (uzun kenar ≤ 2000, EXIF yönü uygulanır, meta veri atılır) diske yazar ve kaydeder.
 * Tür uzantıdan ya da tarayıcının gönderdiği MIME'dan değil sharp'ın okuduğu biçimden belirlenir.
 * Hata olursa ne dosya ne kayıt kalır. Yetki çağıranın işidir (requireSite).
 */
export async function medyaKaydet(site: PanelSite, dosya: File): Promise<MedyaSonuc> {
  if (!dosya.size) return { ok: false, hata: "Bir dosya seçin." };
  if (dosya.size > MEDYA_MAKS_BAYT) return { ok: false, hata: "Dosya en fazla 8 MB olabilir." };
  const girdi = Buffer.from(await dosya.arrayBuffer());

  let meta: Metadata;
  try {
    meta = await sharp(girdi).metadata(); // yalnız başlık okunur (sınır burada verilirse aşım "görsel değil" diye düşer); piksel sınırı aşağıda
  } catch {
    return { ok: false, hata: "Dosya bir görsel değil." };
  }
  if (!meta.format || !IZINLI.has(meta.format)) return { ok: false, hata: "Yalnız JPG, PNG ya da WebP yüklenebilir." };
  if (!meta.width || !meta.height || meta.width * meta.height > MAKS_PIKSEL) return { ok: false, hata: "Görsel çok büyük (en fazla 50 megapiksel)." };

  let cikti: { data: Buffer; info: OutputInfo };
  try {
    cikti = await sharp(girdi, { limitInputPixels: MAKS_PIKSEL })
      .rotate()
      .resize({ width: UZUN_KENAR, height: UZUN_KENAR, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer({ resolveWithObject: true });
  } catch {
    return { ok: false, hata: "Dosya bir görsel değil." }; // başlığı geçerli ama gövdesi bozuk dosya
  }

  const simdi = new Date();
  const goreli = [site, String(simdi.getFullYear()), String(simdi.getMonth() + 1).padStart(2, "0"), `${randomBytes(12).toString("hex")}.webp`].join("/");
  const tam = path.join(/*turbopackIgnore: true*/ yuklemeKoku(), goreli);
  await mkdir(path.dirname(tam), { recursive: true });
  try {
    await writeFile(tam, cikti.data, { flag: "wx" });
    const [r] = await db
      .insert(medya)
      .values({
        site,
        dosya: goreli,
        ad: dosya.name.slice(0, 255) || "gorsel",
        mime: "image/webp",
        boyut: cikti.info.size,
        genislik: cikti.info.width,
        yukseklik: cikti.info.height,
      })
      .$returningId();
    return { ok: true, medya: { id: r.id, url: medyaUrl(goreli) } };
  } catch (e) {
    // yazma ya da kayıt yarıda kaldıysa dosya da kalmasın (EEXIST: dosya başkasının, dokunma)
    if ((e as NodeJS.ErrnoException).code !== "EEXIST") await rm(tam, { force: true });
    return dbHatasi(e, "medyaKaydet"); // DB hatası params'ta dosya adını taşır; yalnız kod günlüğe
  }
}

/** Sitenin medyasını siler (başka sitenin kaydına dokunmaz). Site ayarlarında portre/foto, tedavi kapağı, video kapağı ya da blog yazısının kapağı/gövdesinde kullanılan görsel silinmez. */
export async function medyaSil(site: PanelSite, id: number): Promise<{ ok: true } | { ok: false; hata: string }> {
  const [k] = await db.select().from(medya).where(and(eq(medya.id, id), eq(medya.site, site)));
  if (!k) return { ok: false, hata: "Görsel bulunamadı." };
  const url = medyaUrl(k.dosya);
  const [ayar] = await db.select({ veri: siteAyar.veri }).from(siteAyar).where(eq(siteAyar.site, site));
  // ponytail: site ayarları, tedavi/video kapakları ve blog yazıları (kapak + gövdedeki adres) denetlenir; başka bir kayıt medya kullanmaya başlayınca buraya eklenmeli
  if (ayar && (ayar.veri.portre === url || ayar.veri.foto === url)) {
    return { ok: false, hata: "Bu görsel site ayarlarında kullanılıyor; önce orada değiştirin." };
  }
  const [kapak] = await db.select({ ad: tedavi.ad }).from(tedavi).where(and(eq(tedavi.site, site), eq(tedavi.kapak, url))).limit(1);
  if (kapak) return { ok: false, hata: `Bu görsel "${kapak.ad}" tedavisinin kapağında kullanılıyor; önce orada değiştirin.` };
  const [videoKapak] = await db.select({ baslik: video.baslik }).from(video).where(and(eq(video.site, site), eq(video.kapak, url))).limit(1);
  if (videoKapak) return { ok: false, hata: `Bu görsel "${videoKapak.baslik}" videosunun kapağında kullanılıyor; önce orada değiştirin.` };
  // gövdede adres düz metin aranır (locate: LIKE'taki "_" ve "%" kaçırma derdi yok)
  const [yazi] = await db
    .select({ baslik: blogYazi.baslik, kapak: blogYazi.kapak })
    .from(blogYazi)
    .where(and(eq(blogYazi.site, site), or(eq(blogYazi.kapak, url), sql`locate(${url}, ${blogYazi.govde}) > 0`)))
    .limit(1);
  if (yazi) return { ok: false, hata: `Bu görsel "${yazi.baslik}" yazısının ${yazi.kapak === url ? "kapağında" : "gövdesinde"} kullanılıyor; önce orada değiştirin.` };
  await db.delete(medya).where(and(eq(medya.id, id), eq(medya.site, site)));
  const tam = medyaDosyaYolu(k.dosya.split("/"));
  if (tam) await rm(tam, { force: true });
  return { ok: true };
}
