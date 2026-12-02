// ponytail: düz JS — Hostinger sunucusunda (eski glibc) SWC yerel ikilisi yüklenmiyor, .ts ayar dosyası derlenemiyor.
// Değerler eski sitelerin .htaccess'inden (scripts/site-parts/htaccess.txt) aynen alındı.
// ponytail: sayfalar satır içi <script>/<style> ve onclick kullandığı için 'unsafe-inline' şart; dış kaynaklar tek tek izinli.
// frame-src/frame-ancestors 'self': KVKK penceresi /kvkk?gomulu=1'i aynı kökenli iframe'de açar.
const CSP =
  "default-src 'self'; script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdn.jsdelivr.net; font-src 'self' data: https://fonts.gstatic.com; img-src 'self' data: https:; connect-src 'self'; frame-src 'self'; frame-ancestors 'self'; form-action 'self'; base-uri 'self'; object-src 'none'; upgrade-insecure-requests";

// Eski adresler köktü: /<slug>.html. Özel kurallar genel /:slug.html kuralından önce gelmeli (ilk eşleşen kazanır).
/** @type {[string, string][]} */
const ESKI_SAYFALAR = [
  ["/index.html", "/"],
  ["/hakkimda.html", "/hakkimda"],
  ["/doktor-jehat-kizilkan.html", "/hakkimda"],
  ["/doktor-betul-kizilkan.html", "/hakkimda"],
  ["/hakkimizda.html", "/hakkimizda"], // Scarlet
  ["/kvkk.html", "/kvkk"],
  ["/acik-riza.html", "/acik-riza"],
  ["/gizlilik.html", "/gizlilik"],
  ["/cerez-politikasi.html", "/cerez-politikasi"],
];

/** @type {import("next").NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  // Kökteki package-lock.json (eski statik site) yüzünden Next çalışma alanı kökünü yanlış bulmasın: izleme ve Turbopack kökü web/.
  outputFileTracingRoot: import.meta.dirname,
  turbopack: { root: import.meta.dirname },
  // Medya yükleme /api/panel/medya route'unda (8 MB sınırı orada); Server Action gövde sınırı varsayılan 1 MB kalır.
  async redirects() {
    return [...ESKI_SAYFALAR, ["/:slug.html", "/tedaviler/:slug"]].map(([source, destination]) => ({ source, destination, permanent: true }));
  },
  // Ortam çağrı anında okunur (testler NODE_ENV'i değiştirir); Next dev eval kullandığı için yalnız geliştirmede 'unsafe-eval'.
  async headers() {
    const dev = process.env.NODE_ENV === "development";
    const hsts = process.env.NODE_ENV === "production";
    return [
      {
        source: "/:path*",
        headers: [
          ...(hsts ? [{ key: "Strict-Transport-Security", value: "max-age=31536000" }] : []),
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          { key: "Content-Security-Policy", value: dev ? CSP.replace("script-src 'self'", "script-src 'self' 'unsafe-eval'") : CSP },
        ],
      },
    ];
  },
};

export default nextConfig;
