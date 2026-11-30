import { sql } from "drizzle-orm";
import {
  boolean,
  customType,
  index,
  int,
  mediumtext,
  mysqlEnum,
  mysqlTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/mysql-core";
import type { SiteKey } from "@/lib/site";

// --- JSON alan tipleri (boş değer = "" / []; panel formları bunu varsayar) ---

/** Sitenin ana sayfasında/alt sayfalarında görünen, başka tablosu olmayan metinler (panel "Sayfa metinleri"). */
export type SiteMetin = {
  menuOne: { baslik: string; metin: string }; // İşlemler menüsündeki öne çıkan kutu
  hizmetAlt: string; // {k} = başlık sayısı (yazıyla), {n} = tedavi sayısı
  birim: { varsayilan: string }; // kart sayacı: "16 tedavi"; kategori bazında tedavi_kategori.birim
  hizmetSon: { vurgu: string; metin: string; buton: string };
  plan: string; // "size uygun ___ planı"
  hakkimdaIkinci: { href: string; metin: string; dis?: boolean };
  slogan: [string, string, string];
  footerEk: string; // footer açıklamasının unvandan sonraki cümlesi
  talep: string; // detay sayfasındaki ikincil talep düğmesi
};

export type SiteAyar = {
  ad: string;
  unvan: string;
  telefon: string;
  whatsapp: string;
  eposta: string;
  adres: string;
  kurum: string;
  randevuUrl: string;
  sosyal: { instagram: string; tiktok: string; youtube: string };
  hero: {
    ust: string;
    baslik: string;
    vurgu: string;
    alt: string;
    deneyim: { deger: string; etiket: string };
  };
  oneCikan: { no: string; baslik: string; alt: string; hedef: string }[];
  portre: string; // hero görseli
  foto: string; // hakkımda görseli
  /** Footer "Hizmetler" sütunu. slug boşsa #hizmetler; doluysa yayındaki tedaviye bağlanır, yoksa gizlenir. etiket boşsa tedavinin adı. */
  footerHizmetler: { slug: string; etiket: string; populer: boolean }[];
  footerUyari: string;
  kvkk: { sorumlu: string; adres: string; eposta: string };
  seo: { baslik: string; aciklama: string };
  bakim: boolean;
  bildirimEpostalari: string[];
  talepSaklamaAy: number;
  /** Yoksa koddaki varsayılan (data/doktor.ts METIN) kullanılır; tohum doldurur. */
  metin?: SiteMetin;
};

/** Tedavi detay sayfası alanları; hepsi isteğe bağlı (scripts/hizmetler/*.json ile aynı içerik). */
export type TedaviDetay = {
  baslik?: string; // sayfa başlığı (h1)
  ozet?: string; // hero alt metni
  kisaca?: { etiket: string; deger: string }[];
  hakkinda?: string[];
  uygunluk?: { giris: string; liste: string[] };
  surec?: { baslik: string; metin: string }[];
  iyilesme?: string[];
  sss?: { soru: string; cevap: string }[];
  guncelleme?: string; // ISO tarih (2026-11-30); yoksa sayfada sabit tarih
};

// `yil` panelde "Yıl / not" etiketiyle girilir: "2018–2019", "Bugün", "Uzmanlık · 2023" gibi serbest metin
type OzgecmisKayit = { yil: string; baslik: string; guncel: boolean };

export type OzgecmisVeri = {
  tanitim: string;
  egitim: OzgecmisKayit[];
  calisma: OzgecmisKayit[];
  diller: string[];
  sertifikalar: string[];
  sayfa?: HakkimdaSayfa; // /hakkimda; seedHakkimda eski doktor-*-kizilkan.html'den doldurur
};

export type HakkimdaSayfa = {
  ust: string; // page-header: overline, h1 (+em), lead
  baslik: string;
  vurgu: string;
  lead: string;
  rozet: string; // pbadge, prole
  rol: string;
  bilgiler: { etiket: string; deger: string }[]; // pfacts
  bio: string; // yalnız <strong> içeren HTML
  egitim: { baslik: string; alt: string; etiket: string }[];
  deneyim: { rol: string; yer: string; yil: string; guncel: boolean }[];
  ilgi: { baslik: string; liste: string[] }; // "Uzmanlık Alanları" / "Mesleki İlgi Alanları"
  sertifikalar: { ad: string; yil: string }[]; // boşsa bölüm yok
  yayinlar: { baslik: string; kunye: string; url: string }[]; // boşsa bölüm yok
  diller: string[]; // "Yabancı Diller" (Türkçe hariç)
  eposta: boolean; // kartta e-posta bağlantısı
  seo: { baslik: string; aciklama: string }; // eski <title> ve meta description
  cta: string; // cta-band paragrafı
};

// --- ortak sütunlar ---

/**
 * JSON kolonu; DDL drizzle'ın json() kolonuyla aynı. MySQL nesne döner, MariaDB'de JSON = LONGTEXT olduğundan string:
 * string gelirse ayrıştırılır, nesne olduğu gibi kalır.
 */
export const jsonKolon = <T>() =>
  customType<{ data: T; driverData: string }>({
    dataType: () => "json",
    toDriver: (v) => JSON.stringify(v),
    fromDriver: (v) => (typeof v === "string" ? JSON.parse(v) : v),
  })();

const id = () => int().primaryKey().autoincrement();
const site = () => varchar({ length: 16 }).$type<SiteKey>().notNull();
const sira = () => int().notNull().default(0);

// --- içerik ---

export const siteAyar = mysqlTable("site_ayar", {
  site: varchar({ length: 16 }).$type<SiteKey>().primaryKey(),
  veri: jsonKolon<SiteAyar>().notNull(),
});

export const tedaviKategori = mysqlTable("tedavi_kategori", {
  id: id(),
  site: site(),
  ad: varchar({ length: 160 }).notNull(),
  aciklama: text(),
  renk: mysqlEnum(["koyu", "bordo", "acik"]).notNull(),
  cizim: varchar({ length: 40 }), // koddaki hazır çizimin anahtarı
  genis: boolean().notNull().default(false),
  birim: varchar({ length: 40 }), // kart sayacı birimi ("08 uygulama"); boşsa metin.birim.varsayilan
  sira: sira(),
});

export const tedavi = mysqlTable(
  "tedavi",
  {
    id: id(),
    site: site(),
    kategoriId: int()
      .notNull()
      .references(() => tedaviKategori.id, { onDelete: "restrict" }),
    ad: varchar({ length: 160 }).notNull(),
    slug: varchar({ length: 160 }).notNull(),
    sira: sira(),
    oneCikar: boolean().notNull().default(false),
    oneCikarSira: int(), // ana sayfa kartındaki sıra; öne çıkmayanlarda null
    kisaAciklama: text(),
    kapak: varchar({ length: 500 }),
    seoBaslik: varchar({ length: 200 }),
    seoAciklama: varchar({ length: 400 }),
    yayinda: boolean().notNull().default(true),
    detay: jsonKolon<TedaviDetay>(),
    detayYayinda: boolean().notNull().default(false),
  },
  (t) => [uniqueIndex("tedavi_site_slug").on(t.site, t.slug), index("tedavi_site_sira").on(t.site, t.sira)],
);

export const sss = mysqlTable("sss", {
  id: id(),
  site: site(),
  soru: varchar({ length: 500 }).notNull(),
  cevap: text().notNull(),
  sira: sira(),
});

export const konu = mysqlTable("konu", {
  id: id(),
  site: site(),
  soru: varchar({ length: 500 }).notNull(),
  cevap: text().notNull(),
  sira: sira(),
});

export const video = mysqlTable("video", {
  id: id(),
  site: site(),
  url: varchar({ length: 500 }).notNull(), // Instagram bağlantısı
  baslik: varchar({ length: 200 }).notNull(),
  kapak: varchar({ length: 500 }),
  sira: sira(),
});

export const ozgecmis = mysqlTable("ozgecmis", {
  site: varchar({ length: 16 }).$type<SiteKey>().primaryKey(),
  veri: jsonKolon<OzgecmisVeri>().notNull(),
});

export const blogKategori = mysqlTable(
  "blog_kategori",
  {
    id: id(),
    site: site(),
    ad: varchar({ length: 160 }).notNull(),
    slug: varchar({ length: 160 }).notNull(),
  },
  (t) => [uniqueIndex("blog_kategori_site_slug").on(t.site, t.slug)],
);

export const blogYazi = mysqlTable(
  "blog_yazi",
  {
    id: id(),
    site: site(),
    baslik: varchar({ length: 200 }).notNull(),
    slug: varchar({ length: 200 }).notNull(),
    ozet: text(),
    govde: mediumtext().notNull(), // temizlenmiş HTML
    kapak: varchar({ length: 500 }),
    kategoriId: int().references(() => blogKategori.id, { onDelete: "set null" }),
    yazar: varchar({ length: 160 }),
    durum: mysqlEnum(["taslak", "yayinda"]).notNull().default("taslak"),
    yayinTarihi: timestamp().default(sql`null`), // açık NULL: explicit_defaults_for_timestamp kapalı sunucuda ON UPDATE eklenmesin
    seoBaslik: varchar({ length: 200 }),
    seoAciklama: varchar({ length: 400 }),
  },
  (t) => [uniqueIndex("blog_yazi_site_slug").on(t.site, t.slug)],
);

export const formTalep = mysqlTable(
  "form_talep",
  {
    id: id(),
    site: site(),
    ad: varchar({ length: 160 }).notNull(),
    telefon: varchar({ length: 40 }).notNull(),
    eposta: varchar({ length: 255 }),
    islem: varchar({ length: 200 }),
    mesaj: text(),
    kvkkOnay: boolean().notNull(),
    okundu: boolean().notNull().default(false),
    olusturma: timestamp().notNull().defaultNow(),
  },
  (t) => [index("form_talep_site_olusturma").on(t.site, t.olusturma)],
);

export const medya = mysqlTable("medya", {
  id: id(),
  site: site(),
  dosya: varchar({ length: 255 }).notNull(), // yükleme klasöründeki göreli yol; adres MEDIA_BASE_URL ile üretilir
  ad: varchar({ length: 255 }).notNull(), // yüklenen özgün dosya adı
  mime: varchar({ length: 100 }).notNull(),
  boyut: int().notNull(), // bayt
  genislik: int(),
  yukseklik: int(),
  alt: varchar({ length: 300 }),
  olusturma: timestamp().notNull().defaultNow(),
});

// --- giriş ---

export const kullanici = mysqlTable(
  "kullanici",
  {
    id: id(),
    eposta: varchar({ length: 255 }).notNull(),
    parolaHash: varchar({ length: 255 }).notNull(),
    rol: mysqlEnum(["yonetici", "editor"]).notNull().default("editor"),
  },
  (t) => [uniqueIndex("kullanici_eposta").on(t.eposta)],
);

export const kullaniciSite = mysqlTable(
  "kullanici_site",
  {
    kullaniciId: int()
      .notNull()
      .references(() => kullanici.id, { onDelete: "cascade" }),
    site: site(),
  },
  (t) => [primaryKey({ columns: [t.kullaniciId, t.site] })],
);

export const oturum = mysqlTable(
  "oturum",
  {
    id: varchar({ length: 64 }).primaryKey(), // çerez değerinin sha256 özeti (hex)
    kullaniciId: int()
      .notNull()
      .references(() => kullanici.id, { onDelete: "cascade" }),
    bitis: timestamp().notNull(),
  },
  (t) => [index("oturum_bitis").on(t.bitis)],
);

export const girisDeneme = mysqlTable(
  "giris_deneme",
  {
    id: id(),
    eposta: varchar({ length: 255 }).notNull(),
    zaman: timestamp().notNull().defaultNow(),
  },
  (t) => [index("giris_deneme_eposta_zaman").on(t.eposta, t.zaman)],
);
