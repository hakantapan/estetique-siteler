import type { Metadata } from "next";
import { requireSite } from "@/lib/panel/yetki";
import { Alici } from "./Alici";
import "@/styles/doktor.css";
import "@/styles/tedavi.css";
import "@/styles/blog.css";
import "@/styles/menu.css";

export const metadata: Metadata = { title: "Canlı önizleme", robots: { index: false, follow: false } };

/** Panel formlarının yanındaki çerçeve; içeriği üst pencereden gelen taslakla çizilir. */
export default async function CanliOnizleme({ params }: PageProps<"/panel/[site]/onizleme/canli">) {
  const { site } = await requireSite((await params).site);
  return (
    <div className={`site-${site} onz-canli`}>
      <Alici site={site} />
    </div>
  );
}
