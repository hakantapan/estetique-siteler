/** Server Action fırlattığında (ağ, sunucu hatası) formda gösterilen sonuç; yazılanlar yerinde kalır. */
export const kayitHatasi = () => ({ ok: false as const, hatalar: { form: "Kaydedilemedi; bağlantınızı kontrol edip yeniden deneyin." } });
