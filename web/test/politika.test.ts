import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, test, vi } from "vitest";
import type { SiteAyar } from "@/db/schema";
import { Footer } from "@/components/doktor/Footer";
import { Iletisim } from "@/components/doktor/Iletisim";
import { getDoktorSayfa, type DoktorSayfa } from "@/data/doktor";
import { politikaMetni } from "@/lib/politika";
import { politikaMetadata } from "@/components/politika/PolitikaSayfa";
import { seedSite } from "../scripts/seed";

vi.mock("next/cache", () => ({ unstable_cache: (f: unknown) => f, revalidateTag: () => {} }));
const baslik = vi.hoisted(() => ({ site: "jehat" }));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "x-site": baslik.site }) }));

let s: DoktorSayfa;
let ayar: SiteAyar;
let betul: SiteAyar;
beforeAll(async () => {
  await seedSite("jehat", "../jehat-kizilkan/index.html");
  await seedSite("betul", "../betul-kizilkan/index.html");
  s = await getDoktorSayfa("jehat");
  ayar = s.ayar;
  betul = (await getDoktorSayfa("betul")).ayar;
});

describe("politikaMetni", () => {
  test("başlıklar eski POLICIES ile aynı", () => {
    expect(politikaMetni("kvkk", ayar, "jehat").baslik).toBe("KVKK Aydınlatma Metni");
    expect(politikaMetni("acik-riza", ayar, "jehat").baslik).toBe("Açık Rıza Metni");
    expect(politikaMetni("gizlilik", ayar, "jehat").baslik).toBe("Gizlilik Politikası");
    expect(politikaMetni("cerez-politikasi", ayar, "jehat").baslik).toBe("Çerez Politikası");
  });

  test("Jehat KVKK: sorumlu, e-posta, kurum, saklama süresi ve veritabanı kaydı", () => {
    const g = politikaMetni("kvkk", ayar, "jehat").govde;
    for (const x of ["Op. Dr. Jehat Kızılkan", "info@opdrjehatkizilkan.com", "Central Hospital Kozyatağı", "12 ay", "opdrjehatkizilkan.com"]) expect(g).toContain(x);
    expect(g).toMatch(/veritabanı|kaydedilir/);
    expect(g).toContain("jsDelivr");
    expect(g).not.toMatch(/pravatar|Unsplash|\$[a-z_]/);
  });

  test("çerez metni yalnız paneldeki oturum çerezini anar; üçüncü taraflar güncel", () => {
    const g = politikaMetni("cerez-politikasi", ayar, "jehat").govde;
    expect(g).toContain("<code>oturum</code>");
    expect(g).toContain("panel");
    expect(g).toContain("30 gün");
    expect(g).toContain("kvkk-bilgi-v1");
    expect(g).toContain("Google Fonts (Google LLC) ve jsDelivr (telefon alanı bileşeni)");
    expect(g).not.toMatch(/pravatar|Unsplash/);
  });

  test("ayar değerleri kaçırılarak yerleşir", () => {
    const kotu = { ...ayar, kurum: "<script>alert(1)</script>", kvkk: { ...ayar.kvkk, sorumlu: "<script>x</script>" } };
    for (const tur of ["kvkk", "acik-riza"] as const) {
      const g = politikaMetni(tur, kotu, "jehat").govde;
      expect(g).toContain("&lt;script&gt;");
      expect(g).not.toContain("<script>");
    }
  });

  test("sayfa başlığı eski policy-layout gibi tam adla (iki site)", async () => {
    baslik.site = "jehat";
    expect((await politikaMetadata("kvkk")).title).toBe("KVKK Aydınlatma Metni — Op. Dr. Jehat Kızılkan");
    baslik.site = "betul";
    expect((await politikaMetadata("cerez-politikasi")).title).toBe("Çerez Politikası — Uzm. Dr. Betül Kızılkan");
  });

  test("kurum adına ek yapıştırılmaz (Betül KVKK)", () => {
    const g = politikaMetni("kvkk", betul, "betul").govde;
    expect(betul.kurum).toBe("Medicana Kadıköy Hastanesi");
    expect(g).toContain("ilgili hastaneye (Medicana Kadıköy Hastanesi)");
    expect(g).not.toMatch(/Medicana Kadıköy Hastanesi['’][a-zçğıöşü]/);
  });

  test("kurum boşsa hastane cümleleri çıkmaz", () => {
    const g = politikaMetni("kvkk", { ...ayar, kurum: "" }, "jehat").govde;
    expect(g).not.toContain("bünyesinde aldığınız");
    expect(g).not.toContain("randevu talebiniz doğrultusunda");
  });
});

describe("bilgi penceresi bağlantıları ve form onayları", () => {
  test("footer politika linkleri pencerede açılır", () => {
    const h = renderToStaticMarkup(createElement(Footer, { s }));
    expect(h).toContain('<a href="/kvkk" data-kvkk-modal="KVKK Aydınlatma Metni">KVKK</a>');
    expect(h).toContain('<a href="/gizlilik" data-kvkk-modal="Gizlilik Politikası">Gizlilik Politikası</a>');
    expect(h).toContain('<a href="/cerez-politikasi" data-kvkk-modal="Çerez Politikası">Çerez Politikası</a>');
  });

  test("formda iki zorunlu onay kutusu: aydınlatma ve açık rıza", () => {
    const h = renderToStaticMarkup(createElement(Iletisim, { s }));
    expect(h).toContain('<a href="/kvkk" data-kvkk-modal="KVKK Aydınlatma Metni">KVKK Aydınlatma Metni</a>&#x27;ni okudum ve anladım.');
    expect(h).toMatch(/<input type="checkbox" id="kvkk-riza" required=""[^>]*name="riza"/);
    expect(h).toContain(
      'Paylaştığım sağlık bilgilerimin ön değerlendirme amacıyla işlenmesine <a href="/acik-riza" data-kvkk-modal="Açık Rıza Metni">Açık Rıza Metni</a> kapsamında açık rıza veriyorum.',
    );
    expect(h).toContain('data-hata="riza"');
  });
});
