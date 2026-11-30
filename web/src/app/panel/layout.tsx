import type { Metadata } from "next";
import "@/styles/panel.css";

// Tüm panel sayfaları arama motorlarına kapalı
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function PanelLayout({ children }: { children: React.ReactNode }) {
  return children;
}
