import { replay } from "./engine";
import type { MatchRecord, Rules, TeamSide } from "./types";

export interface StandingRow {
  team: string;
  played: number;
  won: number;
  lost: number;
  tied: number;
  noResult: number;
  points: number;
  runsFor: number;
  oversFor: number;
  runsAgainst: number;
  oversAgainst: number;
  nrr: number;
}

export function netRunRate(runsFor: number, ballsFor: number, runsAgainst: number, ballsAgainst: number, ballsPerOver: number): number {
  if (ballsFor <= 0 || ballsAgainst <= 0) return 0;
  const oversFor = ballsFor / ballsPerOver;
  const oversAgainst = ballsAgainst / ballsPerOver;
  return runsFor / oversFor - runsAgainst / oversAgainst;
}

function ballsFaced(runsBalls: number, wickets: number, rules: Rules): number {
  const quota = rules.oversPerInnings > 0 ? rules.oversPerInnings * rules.ballsPerOver : 0;
  if (quota > 0 && wickets >= rules.maxWickets) return quota;
  return runsBalls;
}

function empty(team: string): StandingRow {
  return {
    team,
    played: 0,
    won: 0,
    lost: 0,
    tied: 0,
    noResult: 0,
    points: 0,
    runsFor: 0,
    oversFor: 0,
    runsAgainst: 0,
    oversAgainst: 0,
    nrr: 0,
  };
}

export function standingsFor(
  teamNames: string[],
  matches: MatchRecord[],
  points: { win: number; loss: number; tie: number; noResult: number },
): StandingRow[] {
  const rows = new Map<string, StandingRow>();
  for (const name of teamNames) rows.set(name, empty(name));
  const ensure = (name: string) => {
    if (!rows.has(name)) rows.set(name, empty(name));
    return rows.get(name)!;
  };

  for (const match of matches) {
    if (match.archived) continue;
    const view = replay(match);
    if (view.status !== "COMPLETED" && view.status !== "ABANDONED") continue;
    const home = ensure(match.teamA);
    const away = ensure(match.teamB);
    home.played += 1;
    away.played += 1;
    if (view.status === "ABANDONED" || view.result?.winner === "NO_RESULT") {
      home.noResult += 1;
      away.noResult += 1;
      home.points += points.noResult;
      away.points += points.noResult;
      continue;
    }
    const first = view.innings[0];
    const second = view.innings[1];
    if (first && second) {
      const credit = (name: string, scored: typeof first, conceded: typeof first) => {
        const row = ensure(name);
        row.runsFor += scored.runs;
        row.oversFor += ballsFaced(scored.legalBalls, scored.wickets, match.rules) / match.rules.ballsPerOver;
        row.runsAgainst += conceded.runs;
        row.oversAgainst += ballsFaced(conceded.legalBalls, conceded.wickets, match.rules) / match.rules.ballsPerOver;
      };
      credit(first.battingName, first, second);
      credit(second.battingName, second, first);
    }
    if (!view.result || view.result.winner === "TIE") {
      home.tied += 1;
      away.tied += 1;
      home.points += points.tie;
      away.points += points.tie;
      continue;
    }
    const winnerName = view.result.winner === ("A" as TeamSide) || view.result.winner === "B"
      ? view.result.winner === "A"
        ? match.teamA
        : match.teamB
      : "";
    if (winnerName === match.teamA) {
      home.won += 1;
      away.lost += 1;
      home.points += points.win;
      away.points += points.loss;
    } else if (winnerName === match.teamB) {
      away.won += 1;
      home.lost += 1;
      away.points += points.win;
      home.points += points.loss;
    }
  }

  return [...rows.values()]
    .map((row) => ({
      ...row,
      nrr: netRunRate(row.runsFor, row.oversFor, row.runsAgainst, row.oversAgainst, 1),
    }))
    .sort((a, b) => b.points - a.points || b.nrr - a.nrr || b.won - a.won || a.team.localeCompare(b.team));
}

export function slugify(value: string): string {
  const slug = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return slug || "tournament";
}
