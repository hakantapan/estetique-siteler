import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BlogYazi } from "@/components/blog/BlogYazi";
import { Kabuk } from "@/components/doktor/Kabuk";
import { Nav } from "@/components/doktor/Nav";
import { getBlogTaslak } from "@/data/blog";
import { getDoktorSayfa } from "@/data/doktor";
import { requireSite } from "@/lib/panel/yetki";
import "@/styles/doktor.css";
import "@/styles/blog.css";
import "@/styles/menu.css";

// panel düzeni zaten noindex; önizleme yayında olmayan içerik gösterdiği için burada da açıkça
export const metadata: Metadata = { title: "Önizleme", robots: { index: false, follow: false } };

/** Blog yazısının kaydedilmiş hâli; taslak ya da zamanlanmış olsa da çizilir (yalnız oturumla, o sitenin yetkisiyle). */
export default async function BlogOnizleme({ params }: PageProps<"/panel/[site]/onizleme/blog/[id]">) {
  const p = await params;
  const { site } = await requireSite(p.site);
  const id = /^\d{1,9}$/.test(p.id) ? Number(p.id) : 0;
  const [s, y] = await Promise.all([getDoktorSayfa(site), id ? getBlogTaslak(site, id) : null]);
  if (!y) notFound();
  return (
    <>
      <p className="panel-onizleme-serit" role="note">
        Önizleme: kaydedilmiş hâl. {/* düz <a>: site CSS'i panel sayfasına taşınmasın (tam yükleme) */}
        <a href={`/panel/${site}/blog/${id}`}>← Düzenlemeye dön</a>
      </p>
      {/* site sınıfı: panel başka alan adından açılsa da doğru sitenin stilleri */}
      <div className={`site-${site}`}>
        <Kabuk s={s}>
          <Nav s={s} aktif="blog" />
          <BlogYazi s={s} y={y} />
        </Kabuk>
      </div>
    </>
  );
}
