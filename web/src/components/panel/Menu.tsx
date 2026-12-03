"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Ikon, type IkonAdi } from "./Ikon";

type Rol = "yonetici" | "editor";

const MODULLER = [
  ["Pano", "", "pano"],
  ["Tedaviler", "/tedaviler", "tedavi"],
  ["Blog", "/blog", "blog"],
  ["SSS ve Konular", "/sss", "sss"],
  ["Instagram", "/instagram", "instagram"],
  ["Hakkımda", "/hakkimda", "hakkimda"],
  ["Form talepleri", "/talepler", "talep"],
  ["Medya", "/medya", "medya"],
  ["Site ayarları", "/ayarlar", "ayar"],
] as const;

export function menuOgeleri(site: string, rol: Rol): { ad: string; href: string; ikon: IkonAdi }[] {
  const ogeler = MODULLER.map(([ad, yol, ikon]) => ({ ad, href: `/panel/${site}${yol}`, ikon }));
  return rol === "yonetici" ? [...ogeler, { ad: "Kullanıcılar", href: "/panel/kullanicilar", ikon: "kullanici" as const }] : ogeler;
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
              <Ikon ad={o.ikon} />
              <span>{o.ad}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
