import { requireSite } from "@/lib/panel/yetki";
import { medyaListe } from "./actions";
import { MedyaYonet } from "./MedyaYonet";

export default async function Medya({ params }: PageProps<"/panel/[site]/medya">) {
  const { site } = await requireSite((await params).site);
  return (
    <>
      <h1>Medya</h1>
      <MedyaYonet key={site} site={site} ogeler={await medyaListe(site)} />
    </>
  );
}
