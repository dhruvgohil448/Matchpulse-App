import { Scorer } from "@/components/scorer";

export default async function Page({ params }: { params: Promise<{ scorerKey: string }> }) {
  const { scorerKey } = await params;
  return <Scorer mode="scorer" scorerKey={scorerKey} backHref="/" />;
}
