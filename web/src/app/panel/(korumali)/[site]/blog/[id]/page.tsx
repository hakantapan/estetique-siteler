import { and, asc, eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SilDugmesi } from "@/components/panel/SilDugmesi";
import { db } from "@/db";
import { blogKategori, blogYazi } from "@/db/schema";
import { requireSite } from "@/lib/panel/yetki";
import { blogSil } from "../actions";
import { BlogFormu, type BlogKayit } from "./BlogFormu";

/** Kayıtlı an (UTC) → datetime-local değeri, İstanbul saati (UTC+3, yaz saati yok). */
const yerelTarih = (d: Date | null) => (d ? new Date(d.getTime() + 3 * 36e5).toISOString().slice(0, 16) : "");

export default async function BlogDuzenle({ params }: PageProps<"/panel/[site]/blog/[id]">) {
  const p = await params;
  const { site } = await requireSite(p.site);
  const yeni = p.id === "yeni";
  const id = /^\d{1,9}$/.test(p.id) ? Number(p.id) : 0;
  if (!yeni && !id) notFound();
  const [kategoriler, [kayit]] = await Promise.all([
    db.select({ id: blogKategori.id, ad: blogKategori.ad }).from(blogKategori).where(eq(blogKategori.site, site)).orderBy(asc(blogKategori.ad)),
    yeni ? [undefined] : db.select().from(blogYazi).where(and(eq(blogYazi.id, id), eq(blogYazi.site, site))),
  ]);
  if (!yeni && !kayit) notFound();
  const bos: BlogKayit = { baslik: "", slug: "", ozet: null, govde: "", kapak: null, kategoriId: null, yazar: null, durum: "taslak", yayinTarihi: "", seoBaslik: null, seoAciklama: null };
  return (
    <>
      <p className="panel-geri"><Link href={`/panel/${site}/blog`}>← Blog</Link></p>
      <h1>{kayit ? kayit.baslik : "Yeni yazı"}</h1>
      {/* key: başka kayda/siteye geçilince form durumu sıfırlansın */}
      <BlogFormu
        key={`${site}-${p.id}`}
        site={site}
        id={kayit?.id ?? null}
        kayit={kayit ? { ...kayit, yayinTarihi: yerelTarih(kayit.yayinTarihi) } : bos}
        kategoriler={kategoriler}
      />
      {kayit && (
        <p className="panel-tehlike">
          <SilDugmesi ad={kayit.baslik} sil={blogSil.bind(null, site, kayit.id)} sonra={`/panel/${site}/blog`} />
        </p>
      )}
    </>
  );
}
