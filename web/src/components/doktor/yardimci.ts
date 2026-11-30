import type { DoktorSayfa } from "@/data/doktor";

export type Props = { s: DoktorSayfa };

export const HAKKIMDA = "/hakkimda";
export const BLOG = "/blog";
/** Bölüm bağlantısı her zaman mutlak: ana sayfada aynı belgede kaydırır, alt sayfada ana sayfaya götürür. */
export const bolum = (id: "hizmetler" | "iletisim" | "sss" | "hero") => (id === "hero" ? "/" : `/#${id}`);
/** Veritabanından gelen "#iletisim" gibi göreli hedefler alt sayfalarda da çalışsın. */
export const mutlak = (hedef: string) => (hedef.startsWith("#") ? `/${hedef}` : hedef);
export const POLITIKA = { kvkk: "/kvkk", acikRiza: "/acik-riza", gizlilik: "/gizlilik", cerez: "/cerez-politikasi" } as const;
/** Detay sayfası yayında değilse tedavi bağlantısı iletişime düşer (404 yerine). */
export const tedaviHref = ({ slug, detay }: { slug: string; detay: boolean }) => (detay ? `/tedaviler/${slug}` : bolum("iletisim"));
/** Yayındaki tedaviler slug'a göre; footer ve öne çıkanlar slug'la bağlanır. */
export const tedaviler = (s: DoktorSayfa) => new Map(s.kategoriler.flatMap((k) => k.tedaviler.map((t) => [t.slug, t] as const)));
/** "Op. Dr. Jehat Kızılkan": hero başlığının tamamı. */
export const tamAd = (s: DoktorSayfa) => `${s.ayar.hero.baslik} ${s.ayar.hero.vurgu}`;
export const telHref = (tel: string) => `tel:${tel.replace(/[^\d+]/g, "")}`;
/** Boşsa null: WhatsApp bağlantıları gizlenir. */
export const waHref = (wa: string) => (wa.replace(/\D/g, "") ? `https://wa.me/${wa.replace(/\D/g, "")}` : null);
export const iki = (n: number) => String(n).padStart(2, "0");
const SAYI = ["Sıfır", "Bir", "İki", "Üç", "Dört", "Beş", "Altı", "Yedi", "Sekiz", "Dokuz", "On"];
export const sayiYazi = (n: number) => SAYI[n] ?? String(n);

/** Sekme simgesi (eski sayfaların <link rel="icon">). */
export const IKON =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 22 22'%3E%3Crect width='22' height='22' rx='6' fill='%2354575F'/%3E%3Crect x='6' y='6' width='10' height='10' rx='2' transform='rotate(45 11 11)' fill='%23A23446'/%3E%3C/svg%3E";
