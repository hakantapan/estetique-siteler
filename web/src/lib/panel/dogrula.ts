/**
 * Panelde kaydedilen bağlantı alanları (randevuUrl, sosyal.*, oneCikan.hedef, video.url…) için tek kural:
 * yalnız https:, http:, tel:, mailto:, "/" (göreli) ya da "#" ile başlar; boş geçerli. Başındaki boşluk ya da
 * kontrol karakteri (tarayıcı sekme/satır sonunu siler: "/\t/evil.com" → "//evil.com"), "//" ve "/\" reddedilir.
 */
export const guvenliUrl = (deger: string): boolean =>
  deger === "" || (!/\p{Cc}/u.test(deger) && (/^(https?:|tel:|mailto:|#)/i.test(deger) || /^\/(?![/\\])/.test(deger)));

/** lib/form.ts'teki talep formuyla aynı desen. */
export const epostaGecerli = (deger: string): boolean => deger.length <= 255 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(deger);

/**
 * Tekrar eden alanların (ListeAlani) satır numaraları: "<liste>.<i>" ya da "<liste>.<i>.<alan>" adlarındaki i'ler, sıralı.
 * Tarayıcıda satır silinince numaralar ardışık olmayabilir.
 */
export const satirNolari = (form: FormData, liste: string): number[] =>
  [...new Set([...form.keys()].filter((k) => k.startsWith(`${liste}.`)).map((k) => k.slice(liste.length + 1).split(".")[0]))]
    .filter((n) => /^\d+$/.test(n))
    .map(Number)
    .sort((a, b) => a - b);
