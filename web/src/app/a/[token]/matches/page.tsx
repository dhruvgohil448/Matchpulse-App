import { MatchesScreen } from "@/components/matches-screen";

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <MatchesScreen token={token} />;
}
