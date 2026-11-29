const TR: Record<string, string> = { ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u" };

/** "Göğüs Dikleştirme" -> "gogus-diklestirme"; Türkçe harfler sadeleşir, harf/rakam dışı her şey tek tireye iner. */
export function slugify(s: string): string {
  return s
    .toLocaleLowerCase("tr")
    .replace(/[çğıöşü]/g, (c) => TR[c])
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "") // â, é gibi kalan aksanlar
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}
