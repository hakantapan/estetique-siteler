import { and, asc, eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SilDugmesi } from "@/components/panel/SilDugmesi";
import { db } from "@/db";
import { tedavi, tedaviKategori } from "@/db/schema";
import { requireSite } from "@/lib/panel/yetki";
import { tedaviSil } from "../actions";
import { TedaviFormu, type TedaviKayit } from "./TedaviFormu";

export default async function TedaviDuzenle({ params, searchParams }: PageProps<"/panel/[site]/tedaviler/[id]">) {
  const p = await params;
  const { site } = await requireSite(p.site);
  const yeni = p.id === "yeni";
  const id = /^\d{1,9}$/.test(p.id) ? Number(p.id) : 0;
  if (!yeni && !id) notFound();
  const [kategoriler, [kayit]] = await Promise.all([
    db.select({ id: tedaviKategori.id, ad: tedaviKategori.ad }).from(tedaviKategori).where(eq(tedaviKategori.site, site)).orderBy(asc(tedaviKategori.sira), asc(tedaviKategori.id)),
    yeni ? [undefined] : db.select().from(tedavi).where(and(eq(tedavi.id, id), eq(tedavi.site, site))),
  ]);
  if (!yeni && !kayit) notFound();
  const kategori = Number((await searchParams).kategori) || 0; // listede "bu kategoriye ekle"
  const bos: TedaviKayit = {
    ad: "", slug: "", kategoriId: kategoriler.some((k) => k.id === kategori) ? kategori : 0, yayinda: true, oneCikar: false, oneCikarSira: null,
    kisaAciklama: null, kapak: null, seoBaslik: null, seoAciklama: null, detayYayinda: false, detay: null,
  };
  return (
    <>
      <p className="panel-geri"><Link href={`/panel/${site}/tedaviler`}>← Tedaviler</Link></p>
      <h1>{kayit ? kayit.ad : "Yeni tedavi"}</h1>
      {/* key: başka kayda/siteye geçilince form durumu sıfırlansın */}
      <TedaviFormu key={`${site}-${p.id}`} site={site} id={kayit?.id ?? null} kayit={kayit ?? bos} kategoriler={kategoriler} />
      {kayit && (
        <p className="panel-tehlike">
          <SilDugmesi ad={kayit.ad} sil={tedaviSil.bind(null, site, kayit.id)} sonra={`/panel/${site}/tedaviler`} />
        </p>
      )}
    </>
  );
}
