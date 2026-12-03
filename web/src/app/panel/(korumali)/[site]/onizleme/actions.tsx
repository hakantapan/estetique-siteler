"use server";

import { BlogYazi } from "@/components/blog/BlogYazi";
import { DoktorAnaSayfa } from "@/components/doktor/DoktorAnaSayfa";
import { Hakkimda } from "@/components/doktor/Hakkimda";
import { Sss } from "@/components/doktor/Sss";
import { Instagram, Konular } from "@/components/doktor/Seritler";
import { CtaBand, PageHeader } from "@/components/hakkimda/PageHeader";
import { Profil } from "@/components/hakkimda/Profil";
import { Kabuk } from "@/components/doktor/Kabuk";
import { Nav } from "@/components/doktor/Nav";
import { Digerleri } from "@/components/tedavi/Digerleri";
import { Icerik } from "@/components/tedavi/Icerik";
import { Kunye } from "@/components/tedavi/Kunye";
import { TedaviHero } from "@/components/tedavi/TedaviHero";
import { getDoktorSayfa, siteMetin } from "@/data/doktor";
import { requireSite } from "@/lib/panel/yetki";
import { ayarTaslakVeri } from "../ayarlar/actions";
import { blogTaslakVeri } from "../blog/actions";
import { hakkimdaTaslakVeri } from "../hakkimda/actions";
import { videoTaslakVeri } from "../instagram/actions";
import { soruTaslakVeri } from "../sss/actions";
import { tedaviTaslakVeri } from "../tedaviler/actions";

/** Kaydedilmemiş formu sitedeki bileşenlerle çizer (canlı önizleme çerçevesi çağırır). Yetki taslak okuyucularda da denetlenir. */
export type OnizlemeTur = "tedavi" | "blog" | "hakkimda" | "hakkimda-ana" | "sss" | "konu" | "anasayfa" | "instagram";

export async function canliOnizle(siteAdi: string, tur: OnizlemeTur, form: FormData) {
  const { site } = await requireSite(siteAdi);
  const s = await getDoktorSayfa(site);
  if (tur === "instagram") {
    const t = { ...s, videolar: await videoTaslakVeri(site, form) };
    return <Kabuk s={t}><Nav s={t} /><Instagram s={t} /></Kabuk>;
  }
  if (tur === "anasayfa") {
    const ayar = (await ayarTaslakVeri(site, form)) ?? s.ayar;
    return <DoktorAnaSayfa s={{ ...s, ayar, metin: siteMetin(ayar, site) }} />;
  }
  if (tur === "hakkimda" || tur === "hakkimda-ana") {
    const ozgecmis = (await hakkimdaTaslakVeri(site, form)) ?? s.ozgecmis;
    const t = { ...s, ozgecmis };
    if (tur === "hakkimda-ana") return <Kabuk s={t}><Nav s={t} /><Hakkimda s={t} /></Kabuk>;
    if (!ozgecmis.sayfa) return <p className="onz-bekle">Bu sitede Hakkımda sayfası yok.</p>;
    const h = { ...t, hakkimda: ozgecmis.sayfa };
    return (
      <Kabuk s={h} cta={<CtaBand s={h} />}>
        <Nav s={h} aktif="hakkimda" />
        <div className="pattern-region">
          <PageHeader h={h.hakkimda} />
          <Profil s={h} />
        </div>
      </Kabuk>
    );
  }
  if (tur === "sss" || tur === "konu") {
    const liste = await soruTaslakVeri(site, tur, form);
    const t = tur === "sss" ? { ...s, sss: liste } : { ...s, konular: liste };
    return <Kabuk s={t}><Nav s={t} />{tur === "sss" ? <Sss s={t} /> : <Konular s={t} />}</Kabuk>;
  }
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
