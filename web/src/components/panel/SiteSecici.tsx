"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { aktifSite } from "./Menu";

const AD: Record<string, string> = { jehat: "Jehat Kızılkan", betul: "Betül Kızılkan" };

/** Yalnız izinli siteler; diğer siteye aynı modülde geçer (kayıt kimlikleri siteye özgü olduğundan modülün kök sayfasına). */
export function SiteSecici({ siteler }: { siteler: string[] }) {
  const yol = usePathname();
  const aktif = aktifSite(yol, siteler);
  const parca = yol.split("/");
  const modul = siteler.includes(parca[2]) && parca[3] ? `/${parca[3]}` : "";
  return (
    <nav aria-label="Site seçimi" className="panel-site-secici">
      {siteler.map((s) => (
        <Link key={s} href={`/panel/${s}${modul}`} aria-current={s === aktif ? "page" : undefined}>
          {AD[s] ?? s}
        </Link>
      ))}
    </nav>
  );
}
