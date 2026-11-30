import { Ok } from "@/components/doktor/ikonlar";
import { bolum, tedaviHref } from "@/components/doktor/yardimci";
import type { TedaviSayfa } from "@/data/doktor";

export function Digerleri({ t }: { t: TedaviSayfa }) {
  if (!t.kardesler.length) return null;
  return (
    <section className="others">
      <div className="others-in">
        <div className="others-h"><h2>Bu başlıktaki <em>diğer işlemler</em></h2><a href={bolum("hizmetler")}>Tüm işlemler →</a></div>
        <ul>{t.kardesler.map((x) => <li key={x.slug}><a href={tedaviHref(x)}><span>{x.ad}</span><Ok /></a></li>)}</ul>
      </div>
    </section>
  );
}
