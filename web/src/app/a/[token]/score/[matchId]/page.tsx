import { Scorer } from "@/components/scorer";

export default async function Page({ params }: { params: Promise<{ token: string; matchId: string }> }) {
  const { token, matchId } = await params;
  return <Scorer mode="admin" token={token} matchId={matchId} backHref={`/a/${token}`} />;
}
