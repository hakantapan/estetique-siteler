import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { OTURUM_CEREZ } from "@/lib/auth/session";
import { bakimdaMi, bakimMuaf } from "@/lib/bakim";
import { resolveSite } from "@/lib/site";

// Next 16: "middleware" dosya kuralı proxy olarak yeniden adlandırıldı ve Node.js çalışma zamanında çalışır
// (runtime ayarı proxy'de verilemez); bu yüzden DB (lib/bakim, lib/auth/session üzerinden) burada içe aktarılabilir.
export async function proxy(req: NextRequest) {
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
  // Bakımdaki sitede muaf olmayan her yol (form API'si dahil) bakım sayfasına 503 ile yazılır; durum kodu rewrite'ta korunur.
  if (!bakimMuaf(yol) && (await bakimdaMi(site))) {
    return NextResponse.rewrite(new URL("/bakim", req.url), { status: 503, headers: { "Retry-After": "3600" }, request: { headers: requestHeaders } });
  }
  return NextResponse.next({ request: { headers: requestHeaders } });
}

// Hariç tutulan yollarda istemcinin x-site başlığı olduğu gibi kalır; bunların altında asla getSiteKey() çağırma.
export const config = {
  matcher: ["/((?!_next/|img/|uploads/|favicon\\.ico).*)"],
};
