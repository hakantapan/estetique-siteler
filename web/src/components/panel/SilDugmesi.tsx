"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

/**
 * Silme düğmesi: önce tarayıcı onayı, sonra `sil` (bağlı Server Action, ör. `tedaviSil.bind(null, site, id)`; yetkiyi sunucu denetler).
 * Başarıda `sonra` adresine gider, yoksa sayfayı tazeler; hata düğmenin yanında görünür.
 */
export function SilDugmesi({ ad, sil, sonra }: { ad: string; sil: () => Promise<{ ok: true } | { ok: false; hata: string }>; sonra?: string }) {
  const router = useRouter();
  const [hata, setHata] = useState("");
  const [bekliyor, basla] = useTransition();
  return (
    <span className="panel-sil">
      <button
        type="button"
        disabled={bekliyor}
        aria-label={`${ad}: sil`}
        onClick={() => {
          if (!confirm(`"${ad}" silinsin mi? Bu işlem geri alınamaz.`)) return;
          setHata("");
          basla(async () => {
            const r = await sil().catch(() => ({ ok: false as const, hata: "Silinemedi; bağlantınızı kontrol edin." }));
            if (!r.ok) return setHata(r.hata);
            if (sonra) router.push(sonra);
            else router.refresh();
          });
        }}
      >
        Sil
      </button>
      {hata && <span role="alert" className="panel-hata">{hata}</span>}
    </span>
  );
}
