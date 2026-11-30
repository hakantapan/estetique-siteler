export type TalepGirdi = {
  ad: string;
  telefon: string;
  eposta: string | null;
  islem: string | null;
  mesaj: string | null;
  kvkkOnay: true; // aydınlatma (kvkk) ve açık rıza (riza) ikisi birden true
};

export type TalepSonuc =
  | { ok: true; veri: TalepGirdi }
  | { ok: false; hatalar: Record<string, string> }
  | { ok: false; spam: true };

const kirp = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/** İletişim formu gövdesini doğrular; hata metinleri doğrudan kullanıcıya gösterilir. */
export function validateTalep(v: unknown): TalepSonuc {
  if (typeof v !== "object" || v === null || Array.isArray(v)) return { ok: false, hatalar: { form: "Geçersiz istek." } };
  const o = v as Record<string, unknown>;
  // bal küpü: insanlar görmez, botlar doldurur
  if (o.web != null && String(o.web).trim() !== "") return { ok: false, spam: true };

  const ad = kirp(o.ad), telefon = kirp(o.telefon), eposta = kirp(o.eposta), islem = kirp(o.islem), mesaj = kirp(o.mesaj);
  const hatalar: Record<string, string> = {};
  if (!ad) hatalar.ad = "Adınızı yazın.";
  else if (ad.length > 100) hatalar.ad = "Adınız en fazla 100 karakter olabilir.";
  // ( ) + - boşluk atılır; kalan 10-13 rakam olmalı (veritabanı alanı 40 karakter)
  if (!/^\d{10,13}$/.test(telefon.replace(/[\s()+-]/g, "")) || telefon.length > 40) hatalar.telefon = "Geçerli bir telefon numarası yazın.";
  if (eposta && (eposta.length > 255 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(eposta))) hatalar.eposta = "Geçerli bir e-posta adresi yazın.";
  if (islem.length > 120) hatalar.islem = "İşlem en fazla 120 karakter olabilir.";
  if (mesaj.length > 2000) hatalar.mesaj = "Mesaj en fazla 2000 karakter olabilir.";
  if (o.kvkk !== true) hatalar.kvkk = "Devam etmek için KVKK metnini onaylayın.";
  if (o.riza !== true) hatalar.riza = "Açık rıza onayı gerekli.";
  if (Object.keys(hatalar).length) return { ok: false, hatalar };

  return { ok: true, veri: { ad, telefon, eposta: eposta || null, islem: islem || null, mesaj: mesaj || null, kvkkOnay: true } };
}
