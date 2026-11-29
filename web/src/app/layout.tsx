import { headers } from "next/headers";
import { SITE_KEYS, type SiteKey } from "@/lib/site";

// Kök düzen bilerek boş: doktor CSS'i ve <head> bağlantıları sayfanın kendisinde, panel bunları almaz.
// x-site burada hoşgörülü okunur (getSiteKey 404 atar); proxy dışı yolların 404 sayfası da bu düzenle çizilir.
export default async function RootLayout({ children }: LayoutProps<"/">) {
  const site = (await headers()).get("x-site");
  const gecerli = (SITE_KEYS as readonly string[]).includes(site ?? "") ? (site as SiteKey) : null;
  return (
    <html lang="tr">
      <body className={gecerli ? `site-${gecerli}` : undefined}>{children}</body>
    </html>
  );
}
