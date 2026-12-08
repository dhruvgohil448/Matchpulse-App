import { TournamentForm } from "@/components/tournament-screens";

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <TournamentForm token={token} />;
}
