import type { DoktorSayfa } from "@/data/doktor";

export type Props = { s: DoktorSayfa };

export const HAKKIMDA = "/hakkimda";
export const tedaviHref = (slug: string) => `/tedaviler/${slug}`;
/** "Op. Dr. Jehat Kızılkan": hero başlığının tamamı. */
export const tamAd = (s: DoktorSayfa) => `${s.ayar.hero.baslik} ${s.ayar.hero.vurgu}`;
export const telHref = (tel: string) => `tel:${tel.replace(/[^\d+]/g, "")}`;
/** Boşsa null: WhatsApp bağlantıları gizlenir. */
export const waHref = (wa: string) => (wa.replace(/\D/g, "") ? `https://wa.me/${wa.replace(/\D/g, "")}` : null);
export const iki = (n: number) => String(n).padStart(2, "0");
const SAYI = ["Sıfır", "Bir", "İki", "Üç", "Dört", "Beş", "Altı", "Yedi", "Sekiz", "Dokuz", "On"];
export const sayiYazi = (n: number) => SAYI[n] ?? String(n);
