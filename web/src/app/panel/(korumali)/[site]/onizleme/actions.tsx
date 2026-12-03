"use server";

import { BlogYazi } from "@/components/blog/BlogYazi";
import { Kabuk } from "@/components/doktor/Kabuk";
import { Nav } from "@/components/doktor/Nav";
import { Digerleri } from "@/components/tedavi/Digerleri";
import { Icerik } from "@/components/tedavi/Icerik";
import { Kunye } from "@/components/tedavi/Kunye";
import { TedaviHero } from "@/components/tedavi/TedaviHero";
import { getDoktorSayfa } from "@/data/doktor";
import { requireSite } from "@/lib/panel/yetki";
import { blogTaslakVeri } from "../blog/actions";
import { tedaviTaslakVeri } from "../tedaviler/actions";

/** Kaydedilmemiş formu sitedeki bileşenlerle çizer (canlı önizleme çerçevesi çağırır). Yetki taslak okuyucularda da denetlenir. */
export async function canliOnizle(siteAdi: string, tur: "tedavi" | "blog", form: FormData) {
  const { site } = await requireSite(siteAdi);
  const s = await getDoktorSayfa(site);
  if (tur === "blog") {
    const y = await blogTaslakVeri(site, form);
    return (
      <Kabuk s={s}>
        <Nav s={s} aktif="blog" />
        <BlogYazi s={s} y={y} />
      </Kabuk>
    );
  }
  const t = await tedaviTaslakVeri(site, form);
  return (
    <Kabuk s={s}>
      <Nav s={s} />
      <TedaviHero s={s} t={t} />
      <Kunye t={t} />
      <Icerik s={s} t={t} />
      <Digerleri t={t} />
    </Kabuk>
  );
}
