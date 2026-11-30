import { KvkkPencere } from "@/components/doktor/KvkkPencere";
// eski politika sayfaları yalnız kvkk.css kullanıyordu; doktor.css burada yüklenmez
import "@/styles/politika.css";

export default function PolitikaLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
      {/* eslint-disable-next-line @next/next/no-page-custom-font -- pages/_document kuralı; yazı tipi bilerek yalnızca bu sayfalarda */}
      <link rel="stylesheet" precedence="default" href="https://fonts.googleapis.com/css2?family=Jost:wght@400;500;600&display=swap" />
      {children}
      <KvkkPencere />
    </>
  );
}
