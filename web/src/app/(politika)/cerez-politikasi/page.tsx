import { PolitikaSayfa, politikaMetadata } from "@/components/politika/PolitikaSayfa";

export const generateMetadata = () => politikaMetadata("cerez-politikasi");

export default function Page({ searchParams }: PageProps<"/cerez-politikasi">) {
  return <PolitikaSayfa tur="cerez-politikasi" searchParams={searchParams} />;
}
