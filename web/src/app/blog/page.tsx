import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BlogListe } from "@/components/blog/BlogListe";
import { Kabuk } from "@/components/doktor/Kabuk";
import { Nav } from "@/components/doktor/Nav";
import { IKON, tamAd } from "@/components/doktor/yardimci";
import { getBlogListe } from "@/data/blog";
import { doktorSitesi, getDoktorSayfa } from "@/data/doktor";
import { siteDomain } from "@/lib/site";
import "@/styles/doktor.css";
import "@/styles/blog.css";
import "@/styles/menu.css";

async function oku() {
  const site = await doktorSitesi();
  const [s, yazilar] = await Promise.all([getDoktorSayfa(site), getBlogListe(site)]);
  return yazilar.length ? { s, yazilar } : notFound(); // yazısız site blog sunmaz (menü ve sitemap de gizli)
}

export async function generateMetadata(): Promise<Metadata> {
  const { s } = await oku();
  const title = `Blog | ${tamAd(s)}`;
  const url = `https://${siteDomain(s.site)}/blog`;
  return { title, alternates: { canonical: url }, openGraph: { type: "website", title, url }, icons: { icon: IKON } };
}

export default async function Page() {
  const { s, yazilar } = await oku();
  return (
    <Kabuk s={s}>
      <Nav s={s} aktif="blog" />
      <BlogListe s={s} yazilar={yazilar} />
    </Kabuk>
  );
}
