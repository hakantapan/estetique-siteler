import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BlogYazi, blogUrl } from "@/components/blog/BlogYazi";
import { Kabuk } from "@/components/doktor/Kabuk";
import { Nav } from "@/components/doktor/Nav";
import { IKON, tamAd } from "@/components/doktor/yardimci";
import { getBlogListe, getBlogYazi } from "@/data/blog";
import { doktorSitesi, getDoktorSayfa } from "@/data/doktor";
import "@/styles/doktor.css";
import "@/styles/blog.css";
import "@/styles/menu.css";

async function oku(params: PageProps<"/blog/[slug]">["params"]) {
  const [site, { slug }] = await Promise.all([doktorSitesi(), params]);
  // Rastgele slug önbellek kaydı açmasın, DB'nin harf duyarsız eşleşmesi /ORNEK'i 200 yapmasın: yalnız listedeki tam slug'lar.
  const [s, liste] = await Promise.all([getDoktorSayfa(site), getBlogListe(site)]);
  if (!liste.some((x) => x.slug === slug)) notFound();
  const y = await getBlogYazi(site, slug);
  return y ? { s, y } : notFound();
}

export async function generateMetadata({ params }: PageProps<"/blog/[slug]">): Promise<Metadata> {
  const { s, y } = await oku(params);
  const title = y.seoBaslik ?? `${y.baslik} | ${tamAd(s)}`;
  const description = y.seoAciklama ?? y.ozet ?? undefined;
  const url = blogUrl(s, y.slug);
  return { title, description, alternates: { canonical: url }, openGraph: { type: "article", title, description, url, publishedTime: y.yayinTarihi.toISOString() }, icons: { icon: IKON } };
}

export default async function Page({ params }: PageProps<"/blog/[slug]">) {
  const { s, y } = await oku(params);
  return (
    <Kabuk s={s}>
      <Nav s={s} aktif="blog" />
      <BlogYazi s={s} y={y} />
    </Kabuk>
  );
}
