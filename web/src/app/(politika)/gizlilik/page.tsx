import { PolitikaSayfa, politikaMetadata } from "@/components/politika/PolitikaSayfa";

export const generateMetadata = () => politikaMetadata("gizlilik");

export default function Page({ searchParams }: PageProps<"/gizlilik">) {
  return <PolitikaSayfa tur="gizlilik" searchParams={searchParams} />;
}
