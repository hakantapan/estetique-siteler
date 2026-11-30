import { PolitikaSayfa, politikaMetadata } from "@/components/politika/PolitikaSayfa";

export const generateMetadata = () => politikaMetadata("kvkk");

export default function Page({ searchParams }: PageProps<"/kvkk">) {
  return <PolitikaSayfa tur="kvkk" searchParams={searchParams} />;
}
