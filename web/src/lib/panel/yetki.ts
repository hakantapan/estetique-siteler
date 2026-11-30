import { notFound } from "next/navigation";
import { requireUser, type OturumKullanici } from "@/lib/auth/session";

// Scarlet panelde yok (Plan 4 kapsamı dışı)
export const PANEL_SITELERI = ["jehat", "betul"] as const;
export type PanelSite = (typeof PANEL_SITELERI)[number];

const panelSitesiMi = (v: string): v is PanelSite => (PANEL_SITELERI as readonly string[]).includes(v);

/** Kullanıcının panelde girebildiği siteler: yönetici hepsine, editör yalnız atandıklarına. */
export const izinliSiteler = (k: OturumKullanici): PanelSite[] =>
  PANEL_SITELERI.filter((s) => k.rol === "yonetici" || k.siteler.includes(s));

/** Site panel sitesi mi ve kullanıcı o siteye girebilir mi. requireSite ve JSON yanıtlı route'lar aynı kuralı kullanır. */
export const siteIzinli = (k: OturumKullanici, site: string): site is PanelSite => panelSitesiMi(site) && izinliSiteler(k).includes(site);

/**
 * Her /panel/<site>/… sayfası ve her panel Server Action'ı ilk satırda çağırır.
 * Oturum yoksa /panel/giris'e yönlendirir; site panel sitesi değilse ya da kullanıcı o siteye atanmamışsa 404.
 */
export async function requireSite(site: string): Promise<{ kullanici: OturumKullanici; site: PanelSite }> {
  const kullanici = await requireUser();
  if (!siteIzinli(kullanici, site)) notFound();
  return { kullanici, site };
}

/** Kullanıcılar modülü: yalnız yönetici; editöre 404. */
export async function requireYonetici(): Promise<OturumKullanici> {
  const k = await requireUser();
  if (k.rol !== "yonetici") notFound();
  return k;
}
