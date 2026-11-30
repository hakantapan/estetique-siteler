import type { TedaviSayfa } from "@/data/doktor";

export function Kunye({ t }: { t: TedaviSayfa }) {
  const k = t.tedavi.detay.kisaca;
  if (!k?.length) return null;
  return (
    <section className="kunye" aria-label="Kısaca">
      <dl>{k.map((x) => <div key={x.etiket}><dt>{x.etiket}</dt><dd>{x.deger}</dd></div>)}</dl>
    </section>
  );
}
