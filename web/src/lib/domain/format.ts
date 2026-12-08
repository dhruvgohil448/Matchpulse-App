export function oversDisplay(legalBalls: number, ballsPerOver: number): string {
  const safe = Math.max(1, ballsPerOver);
  const overs = Math.floor(legalBalls / safe);
  const rem = legalBalls % safe;
  return `${overs}.${rem}`;
}

export function runRate(runs: number, legalBalls: number, ballsPerOver: number): number | null {
  if (legalBalls <= 0) return null;
  return (runs * ballsPerOver) / legalBalls;
}

export function formatRate(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return "–";
  return value.toFixed(2);
}

export function strikeRate(runs: number, balls: number): number | null {
  if (balls <= 0) return null;
  return (runs / balls) * 100;
}

export function formatStrike(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return "–";
  return value.toFixed(1);
}

export function economy(runs: number, legalBalls: number, ballsPerOver: number): number | null {
  return runRate(runs, legalBalls, ballsPerOver);
}

export function bowlerLine(
  legalBalls: number,
  maidens: number,
  runs: number,
  wickets: number,
  ballsPerOver: number,
): string {
  return `${oversDisplay(legalBalls, ballsPerOver)}-${maidens}-${runs}-${wickets}`;
}

export function teamRuns(delivery: {
  batRuns: number;
  extras: { wide: number; noBall: number; bye: number; legBye: number; penalty: number };
}): number {
  const e = delivery.extras;
  return delivery.batRuns + e.wide + e.noBall + e.bye + e.legBye + e.penalty;
}

export function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}
