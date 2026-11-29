import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { resolveSite } from "@/lib/site";

// = OTURUM_CEREZ (lib/auth/session.ts); oradan içe aktarılmaz, yoksa DB havuzu proxy paketine girer
const OTURUM_CEREZ = "oturum";

// Next 16: "middleware" dosya kuralı proxy olarak yeniden adlandırıldı.
export function proxy(req: NextRequest) {
  const site = resolveSite(req.headers.get("host"), process.env.SITE);
  if (!site) return new NextResponse("Not found", { status: 404 });
  // Çerez yalnızca var mı diye bakılır; geçerliliğini panel sayfası getSessionUser() ile denetler.
  const yol = req.nextUrl.pathname;
  const panel = yol === "/panel" || yol.startsWith("/panel/");
  if (panel && yol !== "/panel/giris" && !req.cookies.has(OTURUM_CEREZ)) {
    const giris = req.nextUrl.clone();
    giris.pathname = "/panel/giris";
    giris.search = "";
    return NextResponse.redirect(giris);
  }
  // set() istemcinin gönderdiği x-site'ı ezer; başlık sahteleştirilemez.
  const requestHeaders = new Headers(req.headers);
  requestHeaders.set("x-site", site);
  // Scarlet yayında bakımda: ana sayfa yerine bakım sayfası (Plan 3 Scarlet sayfalarıyla kalkar)
  if (site === "scarlet" && yol === "/") {
    return NextResponse.rewrite(new URL("/bakim", req.url), { request: { headers: requestHeaders } });
  }
  return NextResponse.next({ request: { headers: requestHeaders } });
}

// Hariç tutulan yollarda istemcinin x-site başlığı olduğu gibi kalır; bunların altında asla getSiteKey() çağırma.
export const config = {
  matcher: ["/((?!_next/|img/|uploads/|favicon\\.ico).*)"],
};
