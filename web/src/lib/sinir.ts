/**
 * Süreç içi kayan pencere sayacı: döndürülen işlev, anahtarın (IP) son `pencereMs` içindeki sayısı `sinir`e ulaştıysa true döner;
 * ulaşmadıysa bu denemeyi sayar.
 * ponytail: süreç başına sayaç, çok süreçte paylaşılan sınır gerekirse girisDeneme benzeri tabloya taşı
 */
export function sinirSayaci(pencereMs: number, sinir: number): (anahtar: string) => boolean {
  const sayac = new Map<string, number[]>();
  return (anahtar) => {
    const simdi = Date.now();
    // başlık sahteleştirilip anahtar sayısı şişirilirse bellek dolmasın
    if (sayac.size > 5000) for (const [k, z] of sayac) if (simdi - z[z.length - 1] >= pencereMs) sayac.delete(k);
    const z = (sayac.get(anahtar) ?? []).filter((t) => simdi - t < pencereMs);
    sayac.set(anahtar, z);
    if (z.length >= sinir) return true;
    z.push(simdi);
    return false;
  };
}

/**
 * İstemci IP'si: önce x-real-ip, yoksa x-forwarded-for ilk değeri, yoksa "yerel".
 * Hostinger vekili x-real-ip'i kendisi yazar (istemcinin gönderdiğini ezer) ama x-forwarded-for'a istemcinin değerini başa ekler
 * (2026-12-08 canlıda denendi): ilk xff değeri sahtelenebildiği için öncelik x-real-ip'te.
 */
export const istemciIp = (h: Headers): string => h.get("x-real-ip")?.trim() || h.get("x-forwarded-for")?.split(",")[0].trim() || "yerel";
