import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DoktorAnaSayfa } from "@/components/doktor/DoktorAnaSayfa";
import { getDoktorSayfa, type DoktorSite } from "@/data/doktor";
import { getSiteKey } from "@/lib/site";
import "@/styles/doktor.css";

// Scarlet'in "/" isteği proxy'de /bakim'e yeniden yazılır; buraya yalnızca doktor siteleri gelir.
async function doktorSitesi(): Promise<DoktorSite> {
  const site = await getSiteKey();
  return site === "scarlet" ? notFound() : site;
}

const IKON =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 22 22'%3E%3Crect width='22' height='22' rx='6' fill='%2354575F'/%3E%3Crect x='6' y='6' width='10' height='10' rx='2' transform='rotate(45 11 11)' fill='%23A23446'/%3E%3C/svg%3E";

export async function generateMetadata(): Promise<Metadata> {
  const { seo } = (await getDoktorSayfa(await doktorSitesi())).ayar;
  return { title: seo.baslik, description: seo.aciklama, icons: { icon: IKON } };
}

export default async function Page() {
  return <DoktorAnaSayfa s={await getDoktorSayfa(await doktorSitesi())} />;
}
