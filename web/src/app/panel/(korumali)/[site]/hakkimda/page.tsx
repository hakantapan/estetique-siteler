import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { ozgecmis } from "@/db/schema";
import { requireSite } from "@/lib/panel/yetki";
import { HakkimdaFormu } from "./HakkimdaFormu";

export default async function Hakkimda({ params }: PageProps<"/panel/[site]/hakkimda">) {
  const { site } = await requireSite((await params).site);
  const [kayit] = await db.select().from(ozgecmis).where(eq(ozgecmis.site, site));
  if (!kayit) notFound();
  return (
    <>
      <h1>Hakkımda</h1>
      {/* key: site seçiciyle aynı sayfada başka siteye geçilince form durumu (satırlar, yazılanlar) sıfırlansın */}
      <HakkimdaFormu key={site} site={site} veri={kayit.veri} />
    </>
  );
}
