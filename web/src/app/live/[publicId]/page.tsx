import type { Metadata } from "next";
import { LiveUnavailable, LiveView } from "@/components/live-view";
import { HttpError } from "@/server/http";
import { publicMatch } from "@/server/store";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ publicId: string }> }): Promise<Metadata> {
  const { publicId } = await params;
  try {
    const data = await publicMatch(publicId);
    const match = data.match;
    const description = match.result?.text ?? `${match.battingTeamName} ${match.score.runs}/${match.score.wickets} (${match.score.oversDisplay})`;
    return {
      title: `${match.teamA} vs ${match.teamB}`,
      description,
      openGraph: { title: `${match.teamA} vs ${match.teamB}`, description },
    };
  } catch {
    return { title: "Live score" };
  }
}

export default async function Page({ params }: { params: Promise<{ publicId: string }> }) {
  const { publicId } = await params;
  try {
    const data = await publicMatch(publicId);
    return <LiveView initial={data.match} />;
  } catch (error) {
    const message = error instanceof HttpError ? error.message : "This match could not be opened.";
    return <LiveUnavailable message={message} />;
  }
}
