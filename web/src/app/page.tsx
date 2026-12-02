import type { Metadata } from "next";
import { DoktorAnaSayfa } from "@/components/doktor/DoktorAnaSayfa";
import { IKON } from "@/components/doktor/yardimci";
import { doktorSitesi, getDoktorSayfa } from "@/data/doktor";
import "@/styles/doktor.css";
import "@/styles/menu.css";

export async function generateMetadata(): Promise<Metadata> {
  const { seo } = (await getDoktorSayfa(await doktorSitesi())).ayar;
  return { title: seo.baslik, description: seo.aciklama, icons: { icon: IKON } };
}

export default async function Page() {
  return <DoktorAnaSayfa s={await getDoktorSayfa(await doktorSitesi())} />;
}
