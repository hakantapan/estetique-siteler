import type { DoktorSayfa } from "@/data/doktor";
import { Betikler } from "./Betikler";
import { Footer } from "./Footer";
import { Hakkimda } from "./Hakkimda";
import { Hero, OneCikan } from "./Hero";
import { Iletisim } from "./Iletisim";
import { MobilMenu } from "./Nav";
import { Instagram, Konular } from "./Seritler";
import { Cta, Sss } from "./Sss";
import { Uzmanlik } from "./Uzmanlik";

export function DoktorAnaSayfa({ s }: { s: DoktorSayfa }) {
  return (
    <>
      {/* eski sayfanın <head> bağlantıları; React <head>'e taşır */}
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
      {/* eslint-disable-next-line @next/next/no-page-custom-font -- pages/_document kuralı; burada yazı tipi bilerek yalnızca bu sayfada */}
      <link rel="stylesheet" precedence="default" href="https://fonts.googleapis.com/css2?family=Jost:wght@300;400;500;600;700&family=Geist+Mono:wght@400;500&family=Instrument+Serif:ital@0;1&display=swap" />
      <link rel="stylesheet" precedence="default" href="https://cdn.jsdelivr.net/npm/intl-tel-input@29.5.5/dist/css/intlTelInput.min.css" />
      <Hero s={s} />
      <OneCikan s={s} />
      <Iletisim s={s} />
      <Uzmanlik s={s} />
      <Hakkimda s={s} />
      <Instagram s={s} />
      <Konular s={s} />
      <Sss s={s} />
      <Cta s={s} />
      <Footer s={s} />
      <MobilMenu s={s} />
      <Betikler />
    </>
  );
}
