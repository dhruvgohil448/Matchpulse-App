import { MatchAdmin } from "@/components/match-admin";

export default async function Page({ params }: { params: Promise<{ token: string; matchId: string }> }) {
  const { token, matchId } = await params;
  return <MatchAdmin token={token} matchId={matchId} />;
}
