import { and, eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SilDugmesi } from "@/components/panel/SilDugmesi";
import { siteMetin } from "@/data/doktor";
import { db } from "@/db";
import { siteAyar, tedaviKategori } from "@/db/schema";
import { requireSite } from "@/lib/panel/yetki";
import { kategoriSil } from "../../actions";
import { KategoriFormu } from "./KategoriFormu";

export default async function KategoriDuzenle({ params }: PageProps<"/panel/[site]/tedaviler/kategori/[id]">) {
  const p = await params;
  const { site } = await requireSite(p.site);
  const yeni = p.id === "yeni";
  const id = /^\d{1,9}$/.test(p.id) ? Number(p.id) : 0;
  if (!yeni && !id) notFound();
  const [[ayar], [kayit]] = await Promise.all([
    db.select().from(siteAyar).where(eq(siteAyar.site, site)),
    yeni ? [undefined] : db.select().from(tedaviKategori).where(and(eq(tedaviKategori.id, id), eq(tedaviKategori.site, site))),
  ]);
  if (!ayar || (!yeni && !kayit)) notFound();
  return (
    <>
      <p className="panel-geri"><Link href={`/panel/${site}/tedaviler`}>← Tedaviler</Link></p>
      <h1>{kayit ? `Kategori: ${kayit.ad}` : "Yeni kategori"}</h1>
      <KategoriFormu
        key={`${site}-${p.id}`}
        site={site}
        id={kayit?.id ?? null}
        kayit={kayit ?? { ad: "", aciklama: null, renk: "acik", genis: false, birim: null }}
        varsayilanBirim={siteMetin(ayar.veri, site).birim.varsayilan}
      />
      {kayit && (
        <p className="panel-tehlike">
          <SilDugmesi ad={kayit.ad} sil={kategoriSil.bind(null, site, kayit.id)} sonra={`/panel/${site}/tedaviler`} />
        </p>
      )}
    </>
  );
}
