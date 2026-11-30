import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, test, vi } from "vitest";
import { DoktorAnaSayfa } from "@/components/doktor/DoktorAnaSayfa";
import { Hero } from "@/components/doktor/Hero";
import { Kabuk } from "@/components/doktor/Kabuk";
import { POLITIKA, bolum } from "@/components/doktor/yardimci";
import { getDoktorSayfa, type DoktorSayfa } from "@/data/doktor";
import { seedSite } from "../scripts/seed";

// unstable_cache Next istek bağlamı ister; testte işlev olduğu gibi çalışır
vi.mock("next/cache", () => ({ unstable_cache: (f: unknown) => f, revalidateTag: () => {} }));

let s: DoktorSayfa;
beforeAll(async () => {
  await seedSite("jehat", "../jehat-kizilkan/index.html");
  s = await getDoktorSayfa("jehat");
});

// Alt sayfalar da bu kabuğu kullanır: bağlantılar hangi sayfada olursa olsun çalışmalı
const SAYFALAR = {
  "kabuk (nav + footer)": () => renderToStaticMarkup(<Kabuk s={s}><Hero s={s} /></Kabuk>),
  "ana sayfa (tüm bölümler)": () => renderToStaticMarkup(<DoktorAnaSayfa s={s} />),
};

describe("bolum / POLITIKA", () => {
  test("bölüm bağlantıları mutlak; hero ana sayfanın kendisi", () => {
    expect(bolum("sss")).toBe("/#sss");
    expect(bolum("iletisim")).toBe("/#iletisim");
    expect(bolum("hizmetler")).toBe("/#hizmetler");
    expect(bolum("hero")).toBe("/");
  });
  test("politika sayfaları", () => {
    expect(POLITIKA).toEqual({ kvkk: "/kvkk", acikRiza: "/acik-riza", gizlilik: "/gizlilik", cerez: "/cerez-politikasi" });
  });
});

describe.each(Object.entries(SAYFALAR))("%s", (_ad, ciz) => {
  test("sayfa içi (#) bağlantı yok; bölüm ve politika bağlantıları mutlak", () => {
    const html = ciz();
    expect(html).not.toMatch(/<a [^>]*href="#/); // <use href="#cp1"> gibi SVG iç kimlikleri anchor değildir
    for (const h of ['href="#sss"', 'href="#iletisim"', 'href="#hizmetler"', 'href="#hero"', 'href="#"']) expect(html).not.toContain(h);
    for (const h of ['href="/#sss"', 'href="/#iletisim"', 'href="/#hizmetler"', 'href="/"', 'href="/kvkk"', 'href="/gizlilik"', 'href="/cerez-politikasi"']) {
      expect(html).toContain(h);
    }
    expect(html).not.toMatch(/Şartlar|Sitemap/); // karşılığı olmayan ölü bağlantılar kalktı
  });
  test("footer uyarısı her sayfada", () => {
    expect(ciz()).toContain(s.ayar.footerUyari);
  });
});

describe("Kabuk", () => {
  test("yazı tipi ve telefon stilleri, çocuklar, CTA, footer ve mobil menü", () => {
    const html = renderToStaticMarkup(<Kabuk s={s}><p id="icerik">merhaba</p></Kabuk>);
    expect(html).toContain("fonts.googleapis.com/css2?family=Jost");
    expect(html).toContain("intl-tel-input@29.5.5/dist/css/intlTelInput.min.css");
    expect(html).toContain('<p id="icerik">merhaba</p>');
    for (const id of ['id="cta"', 'id="footer"', 'id="mobileMenu"']) expect(html).toContain(id);
    // sıra: çocuklar, CTA, footer, mobil menü
    const sira = ["icerik", 'id="cta"', 'id="footer"', 'id="mobileMenu"'].map((x) => html.indexOf(x));
    expect(sira).toEqual([...sira].sort((a, b) => a - b));
  });
  test("cta verilirse varsayılan CTA yerine o çizilir", () => {
    const html = renderToStaticMarkup(<Kabuk s={s} cta={<section id="ozel-cta" />}><p /></Kabuk>);
    expect(html).toContain('id="ozel-cta"');
    expect(html).not.toContain('id="cta"');
    expect(html).toContain('id="footer"');
  });
  test("cta={null} CTA'yı kaldırır, footer kalır", () => {
    const html = renderToStaticMarkup(<Kabuk s={s} cta={null}><p /></Kabuk>);
    expect(html).not.toContain('id="cta"');
    expect(html).toContain('id="footer"');
  });
});
