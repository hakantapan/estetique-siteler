import { describe, expect, it } from "vitest";
import { iki, sayiYazi, telHref, waHref } from "@/components/doktor/yardimci";

describe("doktor sayfası yardımcıları", () => {
  it("boş WhatsApp bağlantı üretmez (düğmeler gizlenir)", () => {
    expect(waHref("")).toBeNull();
    expect(waHref("+90 532 123 45 67")).toBe("https://wa.me/905321234567");
  });
  it("telefon ve sayaçlar eski sayfadaki gibi", () => {
    expect(telHref("444 7 799")).toBe("tel:4447799");
    expect(iki(9)).toBe("09");
    expect(sayiYazi(5)).toBe("Beş");
    expect(sayiYazi(4)).toBe("Dört");
  });
});
