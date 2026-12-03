import type { Metadata } from "next";
import "@/styles/panel.css";

// Tüm panel sayfaları arama motorlarına kapalı
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function PanelLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" precedence="default" />
      {children}
    </>
  );
}
