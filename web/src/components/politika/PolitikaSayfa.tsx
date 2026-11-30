import type { Metadata } from "next";
import { IKON, POLITIKA, bolum, tamAd } from "@/components/doktor/yardimci";
import { doktorSitesi, getDoktorSayfa } from "@/data/doktor";
import { GUNCELLEME, politikaMetni, type PolitikaTur } from "@/lib/politika";

// scripts/site-parts/policy-layout.html'in karşılığı. Politika sayfaları bu planda yalnız doktor sitelerinde (Scarlet 404).

export async function politikaMetadata(tur: PolitikaTur): Promise<Metadata> {
  const site = await doktorSitesi();
  const s = await getDoktorSayfa(site);
  // eski policy-layout $name gibi tam ad ("Op. Dr. Jehat Kızılkan")
  return { title: `${politikaMetni(tur, s.ayar, site).baslik} — ${tamAd(s)}`, robots: { index: false, follow: true }, icons: { icon: IKON } };
}

/** `?gomulu=1`: bilgi penceresindeki iframe; başlık ve alt bilgi çizilmez, metin içi bağlantılar da gömülü kalır. */
export async function PolitikaSayfa({ tur, searchParams }: { tur: PolitikaTur; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const site = await doktorSitesi();
  const [s, { gomulu }] = await Promise.all([getDoktorSayfa(site), searchParams]);
  const { ayar } = s;
  const g = gomulu === "1";
  const { baslik, govde } = politikaMetni(tur, ayar, site);
  return (
    <div className={g ? "policy gomulu" : "policy"}>
      {!g && (
        <header className="policy-head">
          <a href={bolum("hero")}>{tamAd(s)}</a>
          <a className="back" href={bolum("hero")}>← Ana sayfaya dön</a>
        </header>
      )}
      <main className="policy-main">
        <h1>{baslik}</h1>
        <p className="updated">Son güncelleme: {GUNCELLEME}</p>
        {/* govde politikaMetni'nden: sabit şablon, ayar değerleri kaçırılmış */}
        <div dangerouslySetInnerHTML={{ __html: g ? govde.replace(/href="(\/[a-z-]+)"/g, 'href="$1?gomulu=1"') : govde }} />
      </main>
      {!g && (
        <>
          <footer className="policy-foot">
            <a href={POLITIKA.kvkk}>KVKK Aydınlatma Metni</a>
            <a href={POLITIKA.acikRiza}>Açık Rıza Metni</a>
            <a href={POLITIKA.gizlilik}>Gizlilik Politikası</a>
            <a href={POLITIKA.cerez}>Çerez Politikası</a>
          </footer>
          <p className="policy-note">{ayar.footerUyari}</p>
        </>
      )}
    </div>
  );
}
