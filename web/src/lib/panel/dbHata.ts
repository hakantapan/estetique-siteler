export type FormHata = { ok: false; hatalar: Record<string, string> };

const kod = (e: unknown) => {
  const x = e as { cause?: { code?: string }; code?: string } | null;
  return x?.cause?.code ?? x?.code;
};

/**
 * Bilinmeyen veritabanı hatası: DrizzleQueryError mesajı ve params'ı bağlı değerleri (e-posta, parola özeti, metinler) taşır;
 * hata nesnesi günlüğe yazılmaz, yalnız sabit metin + kod. Parametresiz düz Error fırlatılır (Next onu günlüğe yazsa da veri sızmaz).
 * Next'in redirect/notFound hataları (digest taşır) olduğu gibi geçer.
 */
export function dbHatasi(e: unknown, yer: string): never {
  if (e && typeof e === "object" && "digest" in e) throw e;
  console.error(`${yer}: veritabanı hatası`, kod(e));
  throw new Error(`${yer}: veritabanı hatası`);
}

/**
 * `is`i çalıştırır; ER_DUP_ENTRY → `cift` (verildiyse) alan hataları, ER_DATA_TOO_LONG → "Metin çok uzun.", diğerleri dbHatasi.
 * requireSite/requireYonetici dışarıda kalır.
 */
export async function dbYaz<T>(yer: string, is: () => Promise<T>, cift?: Record<string, string>): Promise<T | FormHata> {
  try {
    return await is();
  } catch (e) {
    const k = kod(e);
    if (k === "ER_DUP_ENTRY" && cift) return { ok: false, hatalar: cift };
    if (k === "ER_DATA_TOO_LONG") return { ok: false, hatalar: { form: "Metin çok uzun." } };
    return dbHatasi(e, yer);
  }
}
