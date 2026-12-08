export interface Pairing {
  round: number;
  home: string;
  away: string;
  note?: string;
}

export function roundRobin(teamNames: string[]): Pairing[] {
  const teams = teamNames.map((name) => name.trim()).filter(Boolean);
  if (teams.length < 2) return [];
  const list: Array<string | null> = [...teams];
  if (list.length % 2 === 1) list.push(null);
  const count = list.length;
  const rounds = count - 1;
  const half = count / 2;
  const fixtures: Pairing[] = [];
  for (let round = 0; round < rounds; round += 1) {
    for (let index = 0; index < half; index += 1) {
      const home = list[index];
      const away = list[count - 1 - index];
      if (home && away) fixtures.push({ round: round + 1, home, away });
    }
    const last = list.pop() ?? null;
    list.splice(1, 0, last);
  }
  return fixtures;
}

export function knockout(teamNames: string[]): Pairing[] {
  const teams = teamNames.map((name) => name.trim()).filter(Boolean);
  if (teams.length < 2) return [];
  let size = 1;
  while (size < teams.length) size *= 2;
  const seeded: Array<string | null> = [...teams];
  while (seeded.length < size) seeded.push(null);
  const fixtures: Pairing[] = [];
  const rounds = Math.log2(size);
  for (let index = 0; index < size; index += 2) {
    const home = seeded[index];
    const away = seeded[index + 1];
    fixtures.push({
      round: 1,
      home: home ?? "Bye",
      away: away ?? "Bye",
      note: !home || !away ? "Bye" : undefined,
    });
  }
  for (let round = 2; round <= rounds; round += 1) {
    const matches = size / 2 ** round;
    for (let index = 0; index < matches; index += 1) {
      fixtures.push({
        round,
        home: "Winner",
        away: "Winner",
        note: "Filled when the previous match is completed",
      });
    }
  }
  return fixtures;
}
