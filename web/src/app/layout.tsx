import { getSiteKey } from "@/lib/site";

// Kök düzen bilerek boş: doktor CSS'i ve <head> bağlantıları sayfanın kendisinde, panel bunları almaz.
export default async function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="tr">
      <body className={`site-${await getSiteKey()}`}>{children}</body>
    </html>
  );
}
