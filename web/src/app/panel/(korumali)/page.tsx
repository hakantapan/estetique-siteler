import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { izinliSiteler, type PanelSite } from "@/lib/panel/yetki";

/** İzinli ilk siteye yönlendirir; isteğin geldiği alan adının sitesi izinliyse o (Scarlet alanından jehat). */
export default async function PanelSayfasi() {
  const siteler = izinliSiteler(await requireUser());
  const host = (await headers()).get("x-site");
  const tercih = (host === "scarlet" ? "jehat" : host) as PanelSite;
  const site = siteler.includes(tercih) ? tercih : siteler[0];
  if (!site) notFound(); // yalnız Scarlet'e atanmış editör
  redirect(`/panel/${site}`);
}
