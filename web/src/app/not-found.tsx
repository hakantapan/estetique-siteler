import type { Metadata } from "next";

export const metadata: Metadata = { title: "Sayfa bulunamadı" };

// Proxy dışında kalan yolların 404'ü de buraya düşer; x-site yok sayılabilir, bu yüzden getSiteKey() çağrılmaz.
export default function NotFound() {
  return (
    <main style={{ minHeight: "100vh", display: "grid", placeContent: "center", gap: "1rem", padding: "2rem", textAlign: "center", fontFamily: "system-ui, sans-serif", color: "#2b2b2b" }}>
      <h1 style={{ margin: 0, fontSize: "1.75rem", fontWeight: 600 }}>Sayfa bulunamadı</h1>
      <p style={{ margin: 0 }}>Aradığınız sayfa taşınmış ya da kaldırılmış olabilir.</p>
      <p style={{ margin: 0 }}>
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- sayfalar arası bağlantılar düz <a> (her sayfa kendi CSS'ini yükler) */}
        <a href="/" style={{ color: "inherit", textDecoration: "underline" }}>Ana sayfaya dön</a>
      </p>
    </main>
  );
}
