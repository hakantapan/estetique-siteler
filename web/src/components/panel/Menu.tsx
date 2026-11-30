"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type Rol = "yonetici" | "editor";

// Blog Plan 5'te eklenir
const MODULLER = [
  ["Pano", ""],
  ["Tedaviler", "/tedaviler"],
  ["SSS ve Konular", "/sss"],
  ["Instagram", "/instagram"],
  ["Hakkımda", "/hakkimda"],
  ["Form talepleri", "/talepler"],
  ["Medya", "/medya"],
  ["Site ayarları", "/ayarlar"],
] as const;

export function menuOgeleri(site: string, rol: Rol): { ad: string; href: string }[] {
  const ogeler = MODULLER.map(([ad, yol]) => ({ ad, href: `/panel/${site}${yol}` }));
  return rol === "yonetici" ? [...ogeler, { ad: "Kullanıcılar", href: "/panel/kullanicilar" }] : ogeler;
}

/** Adresteki site izinliyse o, değilse (ör. /panel/kullanicilar) ilk izinli site. */
export const aktifSite = (yol: string, siteler: string[]) => {
  const s = yol.split("/")[2];
  return siteler.includes(s) ? s : siteler[0];
};

export function Menu({ rol, siteler }: { rol: Rol; siteler: string[] }) {
  const yol = usePathname();
  const ogeler = menuOgeleri(aktifSite(yol, siteler), rol);
  // en uzun eşleşen öğe etkin (Pano her yolun öneki olduğu için)
  const etkin = ogeler.filter((o) => yol === o.href || yol.startsWith(`${o.href}/`)).sort((a, b) => b.href.length - a.href.length)[0];
  return (
    <nav aria-label="Panel menüsü" className="panel-menu">
      <ul>
        {ogeler.map((o) => (
          <li key={o.href}>
            <Link href={o.href} aria-current={o === etkin ? "page" : undefined}>
              {o.ad}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
