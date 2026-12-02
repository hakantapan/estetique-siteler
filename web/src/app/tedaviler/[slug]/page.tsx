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
import "@/styles/menu.css";

async function oku(params: PageProps<"/tedaviler/[slug]">["params"]) {
  const [site, { slug }] = await Promise.all([doktorSitesi(), params]);
  const s = await getDoktorSayfa(site);
  // Rastgele slug önbellek kaydı açmasın, DB'nin harf duyarsız eşleşmesi /LIPOSUCTION'ı 200 yapmasın: yalnız listedeki tam slug'lar.
  if (!s.kategoriler.some((k) => k.tedaviler.some((x) => x.slug === slug && x.detay))) notFound();
  const t = await getTedaviDetay(site, slug);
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
