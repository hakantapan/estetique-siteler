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

/** İstemci IP'si: vekilin x-forwarded-for ilk değeri, yoksa x-real-ip, yoksa "yerel". */
export const istemciIp = (h: Headers): string => h.get("x-forwarded-for")?.split(",")[0].trim() || h.get("x-real-ip") || "yerel";
