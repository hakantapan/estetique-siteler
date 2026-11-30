import type { DoktorSayfa } from "@/data/doktor";
import { Betikler } from "./Betikler";
import { Footer } from "./Footer";
import { KvkkPencere } from "./KvkkPencere";
import { MobilMenu } from "./Nav";
import { Cta } from "./Sss";

/**
 * Her doktor sayfasının ortak kabuğu: yazı tipi ve telefon alanı stilleri, sayfa içeriği (kendi hero'su ve Nav'ı ile), CTA, footer, mobil menü, betikler ve KVKK bilgi penceresi.
 * `cta` verilmezse ana sayfadaki CTA; `null` CTA'yı kaldırır.
 */
export function Kabuk({ s, children, cta }: { s: DoktorSayfa; children: React.ReactNode; cta?: React.ReactNode }) {
  return (
    <>
      {/* eski sayfanın <head> bağlantıları; React <head>'e taşır */}
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
      {/* eslint-disable-next-line @next/next/no-page-custom-font -- pages/_document kuralı; burada yazı tipi bilerek yalnızca doktor sayfalarında */}
      <link rel="stylesheet" precedence="default" href="https://fonts.googleapis.com/css2?family=Jost:wght@300;400;500;600;700&family=Geist+Mono:wght@400;500&family=Instrument+Serif:ital@0;1&display=swap" />
      <link rel="stylesheet" precedence="default" href="https://cdn.jsdelivr.net/npm/intl-tel-input@29.5.5/dist/css/intlTelInput.min.css" />
      {children}
      {cta === undefined ? <Cta s={s} /> : cta}
      <Footer s={s} />
      <MobilMenu s={s} />
      <Betikler />
      <KvkkPencere />
    </>
  );
}
