import type { DoktorSayfa } from "@/data/doktor";
import { Hakkimda } from "./Hakkimda";
import { Hero, OneCikan } from "./Hero";
import { Iletisim } from "./Iletisim";
import { Kabuk } from "./Kabuk";
import { Instagram, Konular } from "./Seritler";
import { Sss } from "./Sss";
import { Uzmanlik } from "./Uzmanlik";

export function DoktorAnaSayfa({ s }: { s: DoktorSayfa }) {
  return (
    <Kabuk s={s}>
      <Hero s={s} />
      <OneCikan s={s} />
      <Iletisim s={s} />
      <Uzmanlik s={s} />
      <Hakkimda s={s} />
      <Instagram s={s} />
      <Konular s={s} />
      <Sss s={s} />
    </Kabuk>
  );
}
