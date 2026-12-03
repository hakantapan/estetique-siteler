import type { Metadata } from "next";
import { requireSite } from "@/lib/panel/yetki";
import { Alici } from "../canli/Alici";
// Hakkımda sayfası doktor.css'siz çizilir (yayındaki sayfa gibi); bu yüzden ayrı çerçeve
import "@/styles/hakkimda.css";
import "@/styles/menu.css";

export const metadata: Metadata = { title: "Canlı önizleme", robots: { index: false, follow: false } };

export default async function CanliHakkimda({ params }: PageProps<"/panel/[site]/onizleme/canli-hakkimda">) {
  const { site } = await requireSite((await params).site);
  return (
    <div className={`site-${site} onz-canli`}>
      <Alici site={site} />
    </div>
  );
}
