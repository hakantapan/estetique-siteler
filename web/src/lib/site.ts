import { headers } from "next/headers";
import { notFound } from "next/navigation";

export type SiteKey = "scarlet" | "jehat" | "betul";
export const SITE_KEYS: readonly SiteKey[] = ["scarlet", "jehat", "betul"];

const DOMAINS: Record<string, SiteKey> = {
  "scarletklinik.com": "scarlet",
  "opdrjehatkizilkan.com": "jehat",
  "dermatologbetulkizilkan.com": "betul",
};

/** Site anahtarının yayındaki alan adı (canonical ve JSON-LD adresleri). */
export const siteDomain = (site: SiteKey): string => Object.keys(DOMAINS).find((d) => DOMAINS[d] === site)!;

const isSiteKey = (v: string): v is SiteKey => (SITE_KEYS as readonly string[]).includes(v);

/** Host başlığından (veya SITE ortam değişkeninden) site anahtarını bulur; bilinmiyorsa null. */
export function resolveSite(host: string | null, envSite?: string): SiteKey | null {
  // ponytail: SITE doluysa hosta bakılmaz; geçersizse sessizce düşmek yerine null (yanlış yapılandırma 404 verir)
  if (envSite) return isSiteKey(envSite) ? envSite : null;
  if (!host) return null;
  const name = host.toLowerCase().replace(/:\d+$/, "").replace(/^www\./, "");
  if (Object.hasOwn(DOMAINS, name)) return DOMAINS[name]; // "in" prototype anahtarlarını (constructor, __proto__) da yakalardı
  const sub = name.endsWith(".localhost") ? name.slice(0, -".localhost".length) : "";
  return isSiteKey(sub) ? sub : null;
}

/** Sunucu bileşenlerinde proxy.ts'nin yazdığı x-site başlığını okur; yoksa 404. */
export async function getSiteKey(): Promise<SiteKey> {
  const key = (await headers()).get("x-site");
  return key && isSiteKey(key) ? key : notFound();
}
