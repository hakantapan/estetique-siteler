"use client";

import { useRouter } from "next/navigation";
import { startTransition, useActionState, useState, type ReactNode } from "react";
import { kayitHatasi } from "@/components/panel/kayitHatasi";
import type { KayitSonuc } from "../tedaviler/actions";
import { konuKaydet, sssKaydet } from "./actions";

type Props = { site: string; tablo: "sss" | "konu"; id: number | null; kayit: { soru: string; cevap: string } };

/** SSS (cevap HTML: kalın/eğik/bağlantı) ve sık sorulan konu (cevap düz metin) formu. Kayıt sunucuda temizlenir; zengin editör yok. */
export function SoruFormu({ site, tablo, id, kayit: k }: Props) {
  const router = useRouter();
  const yol = `/panel/${site}/sss?sekme=${tablo}`;
  const [durum, kaydet, bekliyor] = useActionState<KayitSonuc | null, FormData>(async (_, f) => {
    const r = await (tablo === "sss" ? sssKaydet : konuKaydet)(site, id, f).catch(kayitHatasi);
    if (r.ok && !id) router.replace(`${yol}&duzenle=${r.id}`); // yeni kayıt: sonraki kayıtlar güncellesin
    else if (r.ok) router.refresh(); // listedeki soru metni tazelensin
    return r;
  }, null);
  const [degisti, setDegisti] = useState(false);
  const hatalar = durum && !durum.ok ? durum.hatalar : {};
  const ek = (ad: string, yardim?: ReactNode) => (
    <div id={`${ad}-ek`}>
      {yardim && <small>{yardim}</small>}
      {hatalar[ad] && <p className="panel-hata" role="alert">{hatalar[ad]}</p>}
    </div>
  );
  return (
    <form
      className="panel-form"
      onChange={() => setDegisti(true)}
      onSubmit={(e) => {
        e.preventDefault();
        setDegisti(false);
        const f = new FormData(e.currentTarget);
        startTransition(() => kaydet(f));
      }}
    >
      <section className="panel-bolum">
        <div className="panel-alan">
          <label htmlFor="soru">{tablo === "sss" ? "Soru" : "Konu başlığı"}</label>
          <input id="soru" name="soru" defaultValue={k.soru} aria-invalid={!!hatalar.soru} aria-describedby="soru-ek" />
          {ek("soru")}
        </div>
        <div className="panel-alan">
          <label htmlFor="cevap">{tablo === "sss" ? "Cevap" : "Kısa cevap"}</label>
          <textarea id="cevap" name="cevap" rows={tablo === "sss" ? 6 : 4} defaultValue={k.cevap} aria-invalid={!!hatalar.cevap} aria-describedby="cevap-ek" />
          {ek(
            "cevap",
            tablo === "sss" ? (
              <>
                Kalın için <code>{"<strong>metin</strong>"}</code>, eğik için <code>{"<em>metin</em>"}</code>, bağlantı için <code>{'<a href="/kvkk">metin</a>'}</code> yazın;
                bağlantı adresi <code>https://</code>, <code>http://</code> ya da <code>/</code> ile başlamalı. Başka etiketler kaydedilirken silinir. Satır sonları sayfada boşluk olarak görünür.
              </>
            ) : (
              "Düz metin: etiketler çalışmaz, yazıldığı gibi görünür."
            ),
          )}
        </div>
      </section>
      <div className="panel-kayit">
        <button type="submit" disabled={bekliyor}>Kaydet</button>
        {durum?.ok && !degisti && <p role="status" className="panel-tamam">Kaydedildi.</p>}
        {durum && !durum.ok && <p role="alert" className="panel-hata">{hatalar.form ?? "Kaydedilmedi: işaretli alanlardaki hataları düzeltin."}</p>}
      </div>
    </form>
  );
}
