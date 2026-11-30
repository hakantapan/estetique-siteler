import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { formTalep } from "@/db/schema";
import { tarih } from "@/lib/panel/tarih";
import { requireSite } from "@/lib/panel/yetki";

/** Hücre: `"` ile çevrili; `=`, `+`, `-`, `@` ile başlıyorsa Excel formül olarak çalıştırmasın diye başına `'`. */
const hucre = (v: string | null) => `"${/^[=+\-@]/.test(v ?? "") ? "'" : ""}${(v ?? "").replaceAll('"', '""')}"`;

// Layout route handler'ları korumaz: yetki burada denetlenir
export async function GET(_req: Request, { params }: RouteContext<"/panel/[site]/talepler/csv">) {
  const { site } = await requireSite((await params).site);
  const liste = await db.select().from(formTalep).where(eq(formTalep.site, site)).orderBy(desc(formTalep.olusturma), desc(formTalep.id));
  const satirlar = [
    "Tarih;Ad;Telefon;E-posta;İşlem;Mesaj;Okundu",
    ...liste.map((t) => [tarih(t.olusturma), t.ad, t.telefon, t.eposta, t.islem, t.mesaj, t.okundu ? "Evet" : "Hayır"].map(hucre).join(";")),
  ];
  const gun = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" }); // YYYY-AA-GG
  return new Response(`﻿${satirlar.join("\r\n")}\r\n`, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="talepler-${site}-${gun}.csv"`,
      "cache-control": "no-store",
    },
  });
}
