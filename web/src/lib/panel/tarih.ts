/** Panelde ve bildirimde tarih: İstanbul saatiyle "30 Kas 2026 14:05". */
export const tarih = (d: Date) => d.toLocaleString("tr-TR", { timeZone: "Europe/Istanbul", dateStyle: "medium", timeStyle: "short" });
