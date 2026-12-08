import { bolum } from "@/components/doktor/yardimci";
import type { HakkimdaSayfa } from "@/db/schema";
import type { getHakkimda } from "@/data/doktor";

export type HakkimdaProps = { s: Awaited<ReturnType<typeof getHakkimda>> };

export function PageHeader({ h }: { h: HakkimdaSayfa }) {
  return (
    <section className="page-header">
      <div className="page-header-inner">
        <div className="overline">{h.ust}</div>
        <h1>{h.baslik} <em>{h.vurgu}</em></h1>
        <p className="lead">{h.lead}</p>
      </div>
    </section>
  );
}

const cizgi = { background: "var(--pink)", width: 24, height: 1, display: "inline-block" } as const;

/** Eski Hakkımda sayfasının CTA bandı (ana sayfa CTA'sının yerine). */
export function CtaBand({ s }: HakkimdaProps) {
  return (
    <section className="cta-band">
      <div className="cta-band-inner">
        <div className="overline" style={{ color: "var(--pink)", justifyContent: "center" }}><span style={cizgi}></span>Sırada siz varsınız<span style={cizgi}></span></div>
        <h2>Doğal sonuca bir<br /><em>konsültasyon</em> kadar yakın.</h2>
        <p>{s.hakkimda.cta}</p>
        <div className="cta-band-btns">
          <a href={bolum("iletisim")} className="cta-band-btn primary">Ücretsiz Konsültasyon →</a>
          {s.sss.length > 0 && <a href={bolum("sss")} className="cta-band-btn ghost">Sık sorulanlar</a>}
        </div>
      </div>
    </section>
  );
}
