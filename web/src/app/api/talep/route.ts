import { after } from "next/server";
import { db } from "@/db";
import { formTalep } from "@/db/schema";
import { talepBildir } from "@/lib/eposta";
import { validateTalep } from "@/lib/form";
import { PANEL_SITELERI, type PanelSite } from "@/lib/panel/yetki";
import { eskiTalepleriSil } from "@/lib/talep-saklama";
import { istemciIp, sinirSayaci } from "@/lib/sinir";
import { getSiteKey } from "@/lib/site";

const GOVDE_SINIR = 10 * 1024; // bayt
/** IP başına 10 dakikada 5 talep. */
const sinirAsildi = sinirSayaci(10 * 60 * 1000, 5);

const hataYanit = (hatalar: Record<string, string>) => Response.json({ ok: false, hatalar }, { status: 400 });
const gecersiz = () => hataYanit({ form: "Geçersiz istek." });

export async function POST(req: Request) {
  const site = await getSiteKey();

  if (!req.headers.get("content-type")?.toLowerCase().startsWith("application/json")) return gecersiz();
  if (Number(req.headers.get("content-length")) > GOVDE_SINIR) return gecersiz();
  const metin = await req.text(); // ponytail: content-length'siz (chunked) gövde önce okunur, sonra boyutu denetlenir
  if (Buffer.byteLength(metin) > GOVDE_SINIR) return gecersiz();
  let govde: unknown;
  try {
    govde = JSON.parse(metin);
  } catch {
    return gecersiz();
  }

  const r = validateTalep(govde);
  if ("spam" in r) return Response.json({ ok: true }, { status: 201 }); // bota başarılıymış gibi görünür; yazılmaz, sınıra sayılmaz
  if (!r.ok) return hataYanit(r.hatalar);

  if (sinirAsildi(istemciIp(req.headers))) {
    return Response.json({ ok: false, hata: "Çok fazla talep gönderdiniz. Biraz sonra tekrar deneyin." }, { status: 429 });
  }

  let id: number;
  try {
    [{ insertId: id }] = await db.insert(formTalep).values({ site, ...r.veri });
  } catch (e) {
    // DrizzleQueryError mesajı ve params'ı bağlı değerlerin (ad, telefon, e-posta, mesaj) hepsini taşır; hata nesnesi asla günlüğe yazılmaz; fırlatılan değer null da olabilir
    console.error("form_talep yazılamadı:", (e as { cause?: { code?: string } } | null)?.cause?.code);
    return Response.json(
      { ok: false, hata: "Talebiniz kaydedilemedi. Lütfen biraz sonra tekrar deneyin ya da bizi telefonla arayın." },
      { status: 500 },
    );
  }
  // Scarlet panelde yok (R1): saklama ve bildirim yalnız panel sitelerinde
  if ((PANEL_SITELERI as readonly string[]).includes(site)) {
    const panelSite = site as PanelSite;
    const talep = { id, ...r.veri, olusturma: new Date() };
    // yanıttan sonra: yavaş SMTP ziyaretçiyi bekletmez; talep zaten kaydedildi, hatalar yanıtı bozmaz (talepBildir fırlatmaz)
    after(async () => {
      await eskiTalepleriSil(panelSite).catch(() => console.error("eski talepler silinemedi"));
      await talepBildir(panelSite, talep);
    });
  }
  return Response.json({ ok: true }, { status: 201 });
}
