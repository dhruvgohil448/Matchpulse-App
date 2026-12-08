import { MatchForm } from "@/components/match-form";

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <MatchForm token={token} />;
}
