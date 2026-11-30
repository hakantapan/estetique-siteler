import { getSessionUser } from "@/lib/auth/session";
import { MEDYA_MAKS_BAYT, medyaKaydet } from "@/lib/medya";
import { yenile } from "@/lib/panel/yenile";
import { siteIzinli } from "@/lib/panel/yetki";

const GOVDE_SINIR = MEDYA_MAKS_BAYT + 64 * 1024; // multipart ek yükü için 64 KB pay

const hata = (hata: string, status: number) => Response.json({ ok: false, hata }, { status });

/**
 * Panel görsel yüklemesi (multipart `dosya`, `?site=`). requireSite gibi ama yönlendirme yerine JSON: oturum yoksa 401, site yok/yetkisizse 404.
 * Server Action değil: action gövde sınırı bütün uygulamayı (giriş dahil) kapsardı. Çerez SameSite=Lax; başka siteden gelen POST'a çerez gitmez.
 */
export async function POST(req: Request) {
  const kullanici = await getSessionUser();
  if (!kullanici) return hata("Oturumunuz sona ermiş; sayfayı yenileyip yeniden giriş yapın.", 401);
  const site = new URL(req.url).searchParams.get("site") ?? "";
  if (!siteIzinli(kullanici, site)) return hata("Site bulunamadı.", 404);
  // ponytail: Content-Length yoksa/chunked ise bu denetim atlanır ve req.formData() gövdeyi bütünüyle belleğe alır; sınırı yalnız proxy gövde tamponu koyar (proxy matcher bu yolu kapsar). medyaKaydet boyutu sonradan yine denetler
  if (Number(req.headers.get("content-length")) > GOVDE_SINIR) return hata("Dosya çok büyük (en fazla 8 MB).", 413);

  let dosya: unknown;
  try {
    dosya = (await req.formData()).get("dosya");
  } catch {
    return hata("Geçersiz istek.", 400);
  }
  if (!(dosya instanceof File)) return hata("Bir dosya seçin.", 400);
  const r = await medyaKaydet(site, dosya);
  if (!r.ok) return Response.json(r, { status: 400 });
  yenile(site);
  return Response.json(r);
}
