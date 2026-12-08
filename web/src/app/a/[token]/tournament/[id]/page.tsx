import { TournamentDesk } from "@/components/tournament-screens";

export default async function Page({ params }: { params: Promise<{ token: string; id: string }> }) {
  const { token, id } = await params;
  return <TournamentDesk token={token} id={id} />;
}
