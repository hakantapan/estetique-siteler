/* eslint-disable @next/next/no-img-element -- scripts/site-parts/bakim.html işaretlemesi birebir */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getSiteKey } from "@/lib/site";
import "./bakim.css";

// scripts/site-parts/bakim.html'in karşılığı; proxy Scarlet'in "/" isteğini buraya yazar.
export const metadata: Metadata = { title: "Scarlet Klinik — Yeni sitemiz hazırlanıyor", robots: { index: false } };

export default async function Bakim() {
  if ((await getSiteKey()) !== "scarlet") notFound();
  return (
    <>
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
      {/* eslint-disable-next-line @next/next/no-page-custom-font -- pages/_document kuralı; burada yazı tipi bilerek yalnızca bu sayfada */}
      <link rel="stylesheet" precedence="default" href="https://fonts.googleapis.com/css2?family=Jost:wght@400;500;600&family=Instrument+Serif:ital@1&display=swap" />
      <main>
        <div className="wrap">
          <img className="logo" src="/img/scarlet/scarlet-klinik-logo.jpg" alt="Scarlet Klinik" />
          <h1>Yeni sitemiz <em>çok yakında.</em></h1>
          <p>Sitemizi yeniliyoruz. Bu sırada doktorlarımıza kendi sitelerinden ulaşabilirsiniz.</p>
          <div className="docs">
            <a href="https://opdrjehatkizilkan.com/"><b>Op. Dr. Jehat Kızılkan</b><span>Plastik, Rekonstrüktif ve Estetik Cerrahi</span></a>
            <a href="https://dermatologbetulkizilkan.com/"><b>Uzm. Dr. Betül Kızılkan</b><span>Dermatoloji</span></a>
          </div>
        </div>
      </main>
      <footer>
        <span>© 2026 Scarlet Klinik</span>
        {/* politika sayfaları ve KVKK penceresi Plan 2'de */}
        <a href="/kvkk">KVKK</a>
        <a href="/gizlilik">Gizlilik Politikası</a>
        <a href="/cerez-politikasi">Çerez Politikası</a>
      </footer>
    </>
  );
}
