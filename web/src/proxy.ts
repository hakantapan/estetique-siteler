import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { resolveSite } from "@/lib/site";

// Next 16: "middleware" dosya kuralı proxy olarak yeniden adlandırıldı.
export function proxy(req: NextRequest) {
  const site = resolveSite(req.headers.get("host"), process.env.SITE);
  if (!site) return new NextResponse("Not found", { status: 404 });
  // set() istemcinin gönderdiği x-site'ı ezer; başlık sahteleştirilemez.
  const requestHeaders = new Headers(req.headers);
  requestHeaders.set("x-site", site);
  return NextResponse.next({ request: { headers: requestHeaders } });
}

// Hariç tutulan yollarda istemcinin x-site başlığı olduğu gibi kalır; bunların altında asla getSiteKey() çağırma.
export const config = {
  matcher: ["/((?!_next/|img/|uploads/|favicon\\.ico).*)"],
};
