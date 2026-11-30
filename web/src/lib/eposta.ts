import { eq } from "drizzle-orm";
import nodemailer from "nodemailer";
import { db } from "@/db";
import { siteAyar } from "@/db/schema";
import { tarih } from "@/lib/panel/tarih";
import type { PanelSite } from "@/lib/panel/yetki";
import { siteDomain } from "@/lib/site";

export type BildirimTalep = {
  id: number;
  ad: string;
  telefon: string;
  eposta: string | null;
  islem: string | null;
  mesaj: string | null;
  olusturma: Date;
};

/**
 * Yeni talebi sitenin e-postası + bildirim listesine yollar. SMTP_HOST boşsa hiçbir şey yapmaz.
 * Hiç fırlatmaz: gönderim hatası talebi geri almaz; günlüğe yalnız sabit metin yazılır (hata nesnesi kişisel veri taşıyabilir).
 */
export async function talepBildir(site: PanelSite, talep: BildirimTalep): Promise<void> {
  const host = process.env.SMTP_HOST;
  if (!host) return;
  try {
    const [r] = await db.select({ veri: siteAyar.veri }).from(siteAyar).where(eq(siteAyar.site, site));
    if (!r) return;
    const ayar = r.veri;
    const alicilar = [...new Set([ayar.eposta, ...ayar.bildirimEpostalari].filter(Boolean))];
    if (!alicilar.length) return;
    const port = Number(process.env.SMTP_PORT) || 587;
    const user = process.env.SMTP_USER;
    const tasiyici = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: user ? { user, pass: process.env.SMTP_PASS } : undefined,
    });
    await tasiyici.sendMail({
      from: process.env.SMTP_FROM || user,
      to: alicilar,
      subject: `Yeni form talebi — ${ayar.ad}`,
      text: [
        `Ad: ${talep.ad}`,
        `Telefon: ${talep.telefon}`,
        `E-posta: ${talep.eposta ?? "-"}`,
        `İşlem: ${talep.islem ?? "-"}`,
        `Mesaj: ${talep.mesaj ?? "-"}`,
        `Tarih: ${tarih(talep.olusturma)}`,
        "",
        `Panelde görüntüle: https://${siteDomain(site)}/panel/${site}/talepler/${talep.id}`,
      ].join("\n"),
    });
  } catch {
    console.error("talep bildirimi gönderilemedi");
  }
}
