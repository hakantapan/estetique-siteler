/**
 * Panelde kaydedilen bağlantı alanları (randevuUrl, sosyal.*, oneCikan.hedef, video.url…) için tek kural:
 * yalnız https:, http:, tel:, mailto:, "/" (göreli) ya da "#" ile başlar; boş geçerli. Başındaki boşluk ya da
 * kontrol karakteri (tarayıcı sekme/satır sonunu siler: "/\t/evil.com" → "//evil.com"), "//" ve "/\" reddedilir.
 */
export const guvenliUrl = (deger: string): boolean =>
  deger === "" || (!/\p{Cc}/u.test(deger) && (/^(https?:|tel:|mailto:|#)/i.test(deger) || /^\/(?![/\\])/.test(deger)));

/** lib/form.ts'teki talep formuyla aynı desen. */
export const epostaGecerli = (deger: string): boolean => deger.length <= 255 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(deger);
