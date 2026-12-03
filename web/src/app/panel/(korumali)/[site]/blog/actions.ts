"use server";

import { and, eq, ne } from "drizzle-orm";
import { db } from "@/db";
import { blogKategori, blogYazi } from "@/db/schema";
import { dbYaz } from "@/lib/panel/dbHata";
import { guvenliUrl } from "@/lib/panel/dogrula";
import { temizBlogHtml } from "@/lib/panel/temizle";
import { yenile } from "@/lib/panel/yenile";
import { requireSite, type PanelSite } from "@/lib/panel/yetki";
import { slugify } from "@/lib/slug";
import type { BlogDetay } from "@/data/blog";
import type { IslemSonuc, KayitSonuc } from "../tedaviler/actions";

const GOVDE_MAKS = 1_000_000; // temizlenmiş HTML; sütun mediumtext (16 MB)
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const idGecerli = (id: unknown): id is number => Number.isSafeInteger(id) && (id as number) > 0;

/**
 * datetime-local değeri ("2026-12-05T10:30") İstanbul saati (UTC+3, yaz saati yok) kabul edilir, UTC Date döner.
 * Geçersiz, taşan (30 Şubat, 25:00) ya da TIMESTAMP aralığı (1970–2038) dışındaysa null.
 */
function istanbulTarih(v: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::\d{2})?$/.exec(v);
  if (!m) return null;
  const [y, ay, g, sa, dk] = m.slice(1).map(Number);
  const t = new Date(Date.UTC(y, ay - 1, g, sa - 3, dk));
  const geri = new Date(t.getTime() + 3 * 36e5); // Date taşan değeri kaydırır; geri okuyup girdiyle karşılaştırılır
  const ayni = geri.getUTCFullYear() === y && geri.getUTCMonth() === ay - 1 && geri.getUTCDate() === g && geri.getUTCHours() === sa && geri.getUTCMinutes() === dk;
  return ayni && t.getTime() > 0 && t.getTime() < 2 ** 31 * 1000 ? t : null;
}

/** Canlı önizleme: kaydedilmemiş formu yazı verisine çevirir (gövde kayıttaki gibi temizlenir); hiçbir şey yazılmaz. */
export async function blogTaslakVeri(siteAdi: string, form: FormData): Promise<BlogDetay> {
  const { site } = await requireSite(siteAdi);
  const al = (k: string, maks: number) => String(form.get(k) ?? "").trim().slice(0, maks);
  const baslik = al("baslik", 200) || "Yazı başlığı";
  const kapak = al("kapak", 500);
  const k = al("kategoriId", 9);
  const kategoriId = /^\d{1,9}$/.test(k) ? Number(k) : 0;
  const [kat] = kategoriId
    ? await db.select({ ad: blogKategori.ad }).from(blogKategori).where(and(eq(blogKategori.id, kategoriId), eq(blogKategori.site, site)))
    : [];
  return {
    id: 0,
    slug: al("slug", 200) || slugify(baslik),
    baslik,
    ozet: al("ozet", 2000) || null,
    kapak: kapak && guvenliUrl(kapak) && URL.canParse(kapak, "https://x.invalid") ? kapak : null,
    kategori: kat?.ad ?? null,
    yayinTarihi: istanbulTarih(al("yayinTarihi", 30)) ?? new Date(),
    govde: temizBlogHtml(String(form.get("govde") ?? "").slice(0, GOVDE_MAKS)),
    yazar: al("yazar", 200) || null,
    seoBaslik: null,
    seoAciklama: null,
  };
}

/** Blog formunu kaydeder (id null → yeni). Site, istemci alanından değil bağlı parametreden alınır ve yetkisi denetlenir. */
export async function blogKaydet(siteAdi: string, id: number | null, form: FormData): Promise<KayitSonuc> {
  const { site } = await requireSite(siteAdi);
  // eşzamanlı iki kayıt aynı adresi seçerse benzersiz indeks yakalar
  return dbYaz("blogKaydet", () => blogYaz(site, id, form), { slug: "Bu adres başka bir yazıda kullanılıyor." });
}

async function blogYaz(site: PanelSite, id: number | null, form: FormData): Promise<KayitSonuc> {
  if (id !== null && (!idGecerli(id) || !(await db.select({ id: blogYazi.id }).from(blogYazi).where(and(eq(blogYazi.id, id), eq(blogYazi.site, site)))).length)) {
    return { ok: false, hatalar: { form: "Yazı bulunamadı." } };
  }
  const hatalar: Record<string, string> = {};
  const al = (k: string, maks = 0) => {
    const v = String(form.get(k) ?? "").trim();
    if (maks && v.length > maks) hatalar[k] = `En fazla ${maks} karakter.`;
    return v;
  };

  const baslik = al("baslik", 200);
  if (!baslik) hatalar.baslik = "Başlık gerekli.";
  const slug = al("slug", 200) || slugify(baslik);
  if (!hatalar.slug) {
    if (!slug) {
      if (baslik) hatalar.slug = "Başlıktan adres üretilemedi; bir adres girin.";
    } else if (!SLUG.test(slug)) hatalar.slug = "Yalnız küçük harf, rakam ve tire.";
    else if ((await db.select({ id: blogYazi.id }).from(blogYazi).where(and(eq(blogYazi.site, site), eq(blogYazi.slug, slug), id ? ne(blogYazi.id, id) : undefined))).length) {
      hatalar.slug = "Bu adres başka bir yazıda kullanılıyor.";
    }
  }

  const govde = temizBlogHtml(String(form.get("govde") ?? "")).trim();
  if (!/<img\b/.test(govde) && !govde.replace(/<[^>]*>/g, "").trim()) hatalar.govde = "Yazı gövdesi boş olamaz."; // temizlenince boşalan (<p></p>, yalnız izinsiz etiket) da boş
  else if (govde.length > GOVDE_MAKS) hatalar.govde = `En fazla ${GOVDE_MAKS.toLocaleString("tr-TR")} karakter.`;

  const kapak = al("kapak", 500);
  if (!guvenliUrl(kapak) || !URL.canParse(kapak, "https://x.invalid")) hatalar.kapak = "Geçerli bir adres girin."; // "http://" gibi değerler guvenliUrl'den geçer ama JSON-LD'de URL oluşturamaz
  const kategori = al("kategoriId");
  const kategoriId = /^\d{1,9}$/.test(kategori) ? Number(kategori) : null;
  if (kategori && (!kategoriId || !(await db.select({ id: blogKategori.id }).from(blogKategori).where(and(eq(blogKategori.id, kategoriId), eq(blogKategori.site, site)))).length)) {
    hatalar.kategoriId = "Geçersiz kategori."; // başka sitenin kategorisi de
  }

  const durum = al("durum");
  if (durum !== "taslak" && durum !== "yayinda") hatalar.durum = "Durum seçin.";
  const tarihMetni = al("yayinTarihi");
  const yayinTarihi = tarihMetni ? istanbulTarih(tarihMetni) : durum === "yayinda" ? new Date() : null; // yayında + tarih boş → kayıt anı
  if (tarihMetni && !yayinTarihi) hatalar.yayinTarihi = "Geçerli bir tarih girin.";

  const veri = {
    baslik,
    slug,
    ozet: al("ozet", 600) || null,
    govde,
    kapak: kapak || null,
    kategoriId,
    yazar: al("yazar", 160) || null,
    durum: durum as "taslak" | "yayinda",
    yayinTarihi,
    seoBaslik: al("seoBaslik", 200) || null,
    seoAciklama: al("seoAciklama", 400) || null,
  };
  if (Object.keys(hatalar).length) return { ok: false, hatalar };

  let yeniId = id;
  if (id) await db.update(blogYazi).set(veri).where(and(eq(blogYazi.id, id), eq(blogYazi.site, site)));
  else yeniId = (await db.insert(blogYazi).values({ ...veri, site }).$returningId())[0].id;
  yenile(site);
  return { ok: true, id: yeniId! };
}

export async function blogSil(siteAdi: string, id: number): Promise<IslemSonuc> {
  const { site } = await requireSite(siteAdi);
  if (!idGecerli(id)) return { ok: false, hata: "Yazı bulunamadı." };
  const r = await dbYaz("blogSil", async (): Promise<IslemSonuc> => {
    const [d] = await db.delete(blogYazi).where(and(eq(blogYazi.id, id), eq(blogYazi.site, site)));
    return d.affectedRows ? { ok: true } : { ok: false, hata: "Yazı bulunamadı." };
  });
  if ("hatalar" in r) return { ok: false, hata: Object.values(r.hatalar)[0] };
  if (r.ok) yenile(site);
  return r;
}

/** Kategori ekler; adres (slug) addan üretilir. Aynı ad ya da aynı adres bu sitede zaten varsa hata. */
export async function blogKategoriKaydet(siteAdi: string, ad: string): Promise<IslemSonuc> {
  const { site } = await requireSite(siteAdi);
  const temiz = String(ad ?? "").trim();
  const slug = slugify(temiz);
  if (!slug) return { ok: false, hata: "Kategori adı gerekli." };
  const r = await dbYaz(
    "blogKategoriKaydet",
    async () => {
      await db.insert(blogKategori).values({ site, ad: temiz, slug });
      return { ok: true as const };
    },
    { ad: "Bu kategori zaten var." },
  );
  if ("hatalar" in r) return { ok: false, hata: Object.values(r.hatalar)[0] };
  yenile(site);
  return r;
}

/** Kategoriyi siler; içindeki yazılar kategorisiz kalır (FK `set null`). */
export async function blogKategoriSil(siteAdi: string, id: number): Promise<IslemSonuc> {
  const { site } = await requireSite(siteAdi);
  if (!idGecerli(id)) return { ok: false, hata: "Kategori bulunamadı." };
  const r = await dbYaz("blogKategoriSil", async (): Promise<IslemSonuc> => {
    const [d] = await db.delete(blogKategori).where(and(eq(blogKategori.id, id), eq(blogKategori.site, site)));
    return d.affectedRows ? { ok: true } : { ok: false, hata: "Kategori bulunamadı." };
  });
  if ("hatalar" in r) return { ok: false, hata: Object.values(r.hatalar)[0] };
  if (r.ok) yenile(site);
  return r;
}
