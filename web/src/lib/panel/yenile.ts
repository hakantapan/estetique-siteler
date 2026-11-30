import { revalidateTag } from "next/cache";
import type { PanelSite } from "./yetki";

/** İçerik değiştiren her panel action'ı kayıttan sonra çağırır; site önbelleği hemen düşer (bayat içerik sunulmaz). */
export function yenile(site: PanelSite): void {
  revalidateTag(`site:${site}`, { expire: 0 });
}
