import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Kabuk } from "@/components/doktor/Kabuk";
import { Nav } from "@/components/doktor/Nav";
import { IKON } from "@/components/doktor/yardimci";
import { Digerleri } from "@/components/tedavi/Digerleri";
import { Icerik } from "@/components/tedavi/Icerik";
import { Kunye } from "@/components/tedavi/Kunye";
import { TedaviHero, sayfaBasligi, sayfaUrl } from "@/components/tedavi/TedaviHero";
import { doktorSitesi, getDoktorSayfa, getTedaviDetay } from "@/data/doktor";
import "@/styles/doktor.css";
import "@/styles/tedavi.css";

async function oku(params: PageProps<"/tedaviler/[slug]">["params"]) {
  const site = await doktorSitesi();
  const [s, t] = await Promise.all([getDoktorSayfa(site), getTedaviDetay(site, (await params).slug)]);
  return t ? { s, t } : notFound();
}

export async function generateMetadata({ params }: PageProps<"/tedaviler/[slug]">): Promise<Metadata> {
  const { s, t } = await oku(params);
  const title = sayfaBasligi(s, t);
  const description = t.tedavi.seoAciklama ?? t.tedavi.kisaAciklama ?? undefined;
  const url = sayfaUrl(s, t);
  return { title, description, alternates: { canonical: url }, openGraph: { type: "article", title, description, url }, icons: { icon: IKON } };
}

export default async function Page({ params }: PageProps<"/tedaviler/[slug]">) {
  const { s, t } = await oku(params);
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
