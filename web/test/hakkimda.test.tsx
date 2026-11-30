import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, test, vi } from "vitest";
import { generateMetadata } from "@/app/hakkimda/page";
import { Kabuk } from "@/components/doktor/Kabuk";
import { Nav } from "@/components/doktor/Nav";
import { CtaBand, PageHeader } from "@/components/hakkimda/PageHeader";
import { Profil } from "@/components/hakkimda/Profil";
import { getHakkimda } from "@/data/doktor";
import { seedHakkimda, seedSite } from "../scripts/seed";

vi.mock("next/cache", () => ({ unstable_cache: (f: unknown) => f, revalidateTag: () => {} }));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "x-site": "jehat" }) }));

const html: Record<"jehat" | "betul", string> = { jehat: "", betul: "" };
beforeAll(async () => {
  for (const site of ["jehat", "betul"] as const) {
    await seedSite(site, `../${site}-kizilkan/index.html`);
    await seedHakkimda(site, `../doktor-${site}-kizilkan.html`);
    const s = await getHakkimda(site);
    // app/hakkimda/page.tsx ile aynı bileşim
    html[site] = renderToStaticMarkup(
      <Kabuk s={s} cta={<CtaBand s={s} />}>
        <Nav s={s} aktif="hakkimda" />
        <div className="pattern-region">
          <PageHeader h={s.hakkimda} />
          <Profil s={s} />
        </div>
      </Kabuk>,
    );
  }
});

const numaralar = (h: string) => [...h.matchAll(/<span class="num">(\d+)<\/span><h2>([^<]+)<\/h2>/g)].map((m) => `${m[1]} ${m[2]}`);

describe("Hakkımda sayfası", () => {
  test("Jehat: bölümler 01–05, Sertifikalar ve Yayınlar yok", () => {
    expect(numaralar(html.jehat)).toEqual(["01 Özgeçmiş", "02 Eğitim", "03 İş Deneyimi", "04 Uzmanlık Alanları", "05 Yabancı Diller"]);
    expect(html.jehat).not.toContain("Yayınlar");
    expect(html.jehat).not.toContain("class=\"pmail\"");
  });

  test("Betül: bölümler 01–07; yayın bağlantısı ve kartta e-posta", () => {
    expect(numaralar(html.betul)).toEqual([
      "01 Özgeçmiş", "02 Eğitim", "03 İş Deneyimi", "04 Mesleki İlgi Alanları", "05 Sertifikalar &amp; Kurslar", "06 Yayınlar", "07 Yabancı Diller",
    ]);
    expect(html.betul).toContain('<a href="https://doi.org/10.1080/15569527.2024.2442584" target="_blank" rel="noopener">doi.org/10.1080/15569527.2024.2442584</a>');
    expect(html.betul).toContain('<a href="mailto:info@dermatologbetulkizilkan.com" class="pmail">info@dermatologbetulkizilkan.com</a>');
    expect(html.betul.match(/class="crow"/g)).toHaveLength(12);
  });

  test("başlık, kart, bio ve güncel deneyim eski işaretlemeyle", () => {
    const h = html.jehat;
    expect(h).toContain('<h1>Op. Dr. Jehat <em>Kızılkan</em></h1>');
    expect(h).toContain('<h2 class="pname">Op. Dr. Jehat Kızılkan</h2>');
    expect(h).toContain('<img src="/img/jehat/dr-jehat-kizilkan-portre.webp" alt="Op. Dr. Jehat Kızılkan"/>');
    expect(h).toContain("<strong>Plastik, Rekonstrüktif ve Estetik Cerrahi Uzmanı</strong>");
    expect(h).toMatch(/<div class="trow current"><span class="dot"><\/span><div class="info"><div class="role">Plastik Cerrahi Uzmanı<\/div>/);
    expect(h.match(/class="trow/g)).toHaveLength(7);
    expect(h).toContain('class="pbtn">Randevu Al <span class="ar">→</span></a>');
  });

  test("nav'da Hakkımda seçili; CTA bandı mutlak bölüm bağlantılarıyla; footer uyarısı", () => {
    for (const h of Object.values(html)) {
      expect(h).toContain('<a href="/hakkimda" class="is-current">Hakkımda</a>');
      expect(h).toContain('<a href="/#iletisim" class="cta-band-btn primary">Ücretsiz Konsültasyon →</a>');
      expect(h).toContain('<a href="/#sss" class="cta-band-btn ghost">Sık sorulanlar</a>');
      expect(h).not.toContain('class="cta"'); // ana sayfa CTA'sı yerine bant
      expect(h).not.toMatch(/href="#/);
      expect(h).toContain("Muayenenin yerini tutmaz. Reklam amaçlı kullanılamaz.");
    }
    expect(html.betul).toContain("Fotoğrafınızı paylaşın; Dr. Betül Kızılkan size uygun planı");
  });

  test("meta: description ve openGraph.description aynı kaynaktan", async () => {
    const m = await generateMetadata();
    expect(m.description).toBeTruthy();
    expect(m.openGraph).toMatchObject({ type: "profile", title: m.title, description: m.description, url: "https://opdrjehatkizilkan.com/hakkimda" });
  });
});
