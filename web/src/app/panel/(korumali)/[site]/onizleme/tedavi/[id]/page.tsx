import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Kabuk } from "@/components/doktor/Kabuk";
import { Nav } from "@/components/doktor/Nav";
import { Digerleri } from "@/components/tedavi/Digerleri";
import { Icerik } from "@/components/tedavi/Icerik";
import { Kunye } from "@/components/tedavi/Kunye";
import { TedaviHero } from "@/components/tedavi/TedaviHero";
import { getDoktorSayfa, getTedaviTaslak } from "@/data/doktor";
import { requireSite } from "@/lib/panel/yetki";
import "@/styles/doktor.css";
import "@/styles/tedavi.css";
import "@/styles/menu.css";

// panel düzeni zaten noindex; önizleme yayında olmayan içerik gösterdiği için burada da açıkça
export const metadata: Metadata = { title: "Önizleme", robots: { index: false, follow: false } };

/** Tedavi detay sayfasının kaydedilmiş hâli; yayında olmasa da çizilir (yalnız oturumla, o sitenin yetkisiyle). */
export default async function TedaviOnizleme({ params }: PageProps<"/panel/[site]/onizleme/tedavi/[id]">) {
  const p = await params;
  const { site } = await requireSite(p.site);
  const id = /^\d{1,9}$/.test(p.id) ? Number(p.id) : 0;
  const [s, t] = await Promise.all([getDoktorSayfa(site), id ? getTedaviTaslak(site, id) : null]);
  if (!t) notFound();
  return (
    <>
      <p className="panel-onizleme-serit" role="note">
        Önizleme: kaydedilmiş hâl{t.tedavi.detay.baslik ? "" : " (detay başlığı boş)"}. {/* düz <a>: site CSS'i panel sayfasına taşınmasın (tam yükleme) */}
        <a href={`/panel/${site}/tedaviler/${id}`}>← Düzenlemeye dön</a>
      </p>
      {/* site sınıfı: panel başka alan adından açılsa da doğru sitenin stilleri */}
      <div className={`site-${site}`}>
        <Kabuk s={s}>
          <Nav s={s} />
          <TedaviHero s={s} t={t} />
          <Kunye t={t} />
          <Icerik s={s} t={t} />
          <Digerleri t={t} />
        </Kabuk>
      </div>
    </>
  );
}
