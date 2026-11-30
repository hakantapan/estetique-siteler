import { PolitikaSayfa, politikaMetadata } from "@/components/politika/PolitikaSayfa";

export const generateMetadata = () => politikaMetadata("acik-riza");

export default function Page({ searchParams }: PageProps<"/acik-riza">) {
  return <PolitikaSayfa tur="acik-riza" searchParams={searchParams} />;
}
