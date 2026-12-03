const TZ = "Europe/Istanbul";
const gunAnahtari = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: TZ });

/** Liste için kısa tarih: "Bugün 14:32", "Dün 09:10", yoksa "3 Ara". */
export function kisaZaman(d: Date, simdi = new Date()): string {
  const saat = d.toLocaleTimeString("tr-TR", { timeZone: TZ, hour: "2-digit", minute: "2-digit" });
  const dun = new Date(simdi.getTime() - 86_400_000);
  if (gunAnahtari(d) === gunAnahtari(simdi)) return `Bugün ${saat}`;
  if (gunAnahtari(d) === gunAnahtari(dun)) return `Dün ${saat}`;
  return d.toLocaleDateString("tr-TR", { timeZone: TZ, day: "numeric", month: "short" });
}

export const basHarf = (ad: string) => ad.trim().charAt(0).toLocaleUpperCase("tr") || "?";
