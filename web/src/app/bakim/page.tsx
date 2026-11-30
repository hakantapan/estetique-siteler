/* eslint-disable @next/next/no-img-element -- scripts/site-parts/bakim.html işaretlemesi birebir */
import type { Metadata } from "next";
import { getDoktorSayfa } from "@/data/doktor";
import { telHref } from "@/components/doktor/yardimci";
import { getSiteKey, type SiteKey } from "@/lib/site";
import "./bakim.css";

/** Doktorun ayarı; DB kapalı ve önbellek soğukken null (bakım sayfası da 500 vermesin, sade metne düşsün). */
const ayarOku = (site: Exclude<SiteKey, "scarlet">) =>
  getDoktorSayfa(site).then(
    (s) => s.ayar,
    () => {
      console.error("bakim: site ayarı okunamadı"); // hata nesnesi bilerek yazılmaz (bağlantı bilgisi sızmasın)
      return null;
    },
  );

// scripts/site-parts/bakim.html'in karşılığı; proxy bakımdaki sitenin isteklerini buraya 503 ile yazar.
export async function generateMetadata(): Promise<Metadata> {
  const site = await getSiteKey();
  const ad = site === "scarlet" ? null : (await ayarOku(site))?.ad;
  const baslik = site === "scarlet" ? "Scarlet Klinik — Yeni sitemiz hazırlanıyor" : `${ad ? `${ad} — ` : ""}Sitemiz kısa bir bakımda`;
  return { title: baslik, robots: { index: false } };
}

export default async function Bakim() {
  const site = await getSiteKey();
  const a = site === "scarlet" ? null : await ayarOku(site);
  if (site !== "scarlet" && !a) {
    return (
      <main>
        <div className="wrap">
          <h1>Sitemiz kısa bir bakımda.</h1>
          <p>Lütfen birkaç dakika sonra yeniden deneyin.</p>
        </div>
      </main>
    );
  }
  return (
    <>
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
      {/* eslint-disable-next-line @next/next/no-page-custom-font -- pages/_document kuralı; burada yazı tipi bilerek yalnızca bu sayfada */}
      <link rel="stylesheet" precedence="default" href="https://fonts.googleapis.com/css2?family=Jost:wght@400;500;600&family=Instrument+Serif:ital@1&display=swap" />
      <main>
        {a ? (
          <div className="wrap">
            <h1>Sitemiz kısa bir <em>bakımda.</em></h1>
            <p>{a.ad} sitesi kısa süre içinde yeniden açılacak. Bu sırada bize telefonla ulaşabilir ya da online randevu alabilirsiniz.</p>
            <div className="docs">
              <a href={telHref(a.telefon)}><b>{a.telefon}</b><span>Telefon</span></a>
              <a href={a.randevuUrl} target="_blank" rel="noopener"><b>Randevu Al</b><span>{a.ad}</span></a>
            </div>
          </div>
        ) : (
          <div className="wrap">
            <img className="logo" src="/img/scarlet/scarlet-klinik-logo.jpg" alt="Scarlet Klinik" />
            <h1>Yeni sitemiz <em>çok yakında.</em></h1>
            <p>Sitemizi yeniliyoruz. Bu sırada doktorlarımıza kendi sitelerinden ulaşabilirsiniz.</p>
            <div className="docs">
              <a href="https://opdrjehatkizilkan.com/"><b>Op. Dr. Jehat Kızılkan</b><span>Plastik, Rekonstrüktif ve Estetik Cerrahi</span></a>
              <a href="https://dermatologbetulkizilkan.com/"><b>Uzm. Dr. Betül Kızılkan</b><span>Dermatoloji</span></a>
            </div>
          </div>
        )}
      </main>
      <footer>
        <span>© 2026 {a ? a.ad : "Scarlet Klinik"}</span>
        <a href="/kvkk">KVKK</a>
        <a href="/gizlilik">Gizlilik Politikası</a>
        <a href="/cerez-politikasi">Çerez Politikası</a>
      </footer>
    </>
  );
}
