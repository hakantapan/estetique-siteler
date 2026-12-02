import type { Metadata } from "next";
import { Kabuk } from "@/components/doktor/Kabuk";
import { Nav } from "@/components/doktor/Nav";
import { IKON } from "@/components/doktor/yardimci";
import { CtaBand, PageHeader } from "@/components/hakkimda/PageHeader";
import { Profil } from "@/components/hakkimda/Profil";
import { doktorSitesi, getHakkimda } from "@/data/doktor";
import { siteDomain } from "@/lib/site";
// eski sayfa kendi <style> bloğunu kullanıyordu; doktor.css burada yüklenmez
import "@/styles/hakkimda.css";
import "@/styles/menu.css";

export async function generateMetadata(): Promise<Metadata> {
  const s = await getHakkimda(await doktorSitesi());
  const { baslik, aciklama } = s.hakkimda.seo;
  const title = baslik || `Hakkımda | ${s.ayar.ad}`;
  const url = `https://${siteDomain(s.site)}/hakkimda`;
  const description = aciklama || undefined;
  return { title, description, alternates: { canonical: url }, openGraph: { type: "profile", title, description, url }, icons: { icon: IKON } };
}

export default async function Page() {
  const s = await getHakkimda(await doktorSitesi());
  return (
    <Kabuk s={s} cta={<CtaBand s={s} />}>
      <Nav s={s} aktif="hakkimda" />
      <div className="pattern-region">
        <PageHeader h={s.hakkimda} />
        <Profil s={s} />
      </div>
    </Kabuk>
  );
}
