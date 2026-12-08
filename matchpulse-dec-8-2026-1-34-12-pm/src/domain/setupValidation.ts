export interface QuickMatchSetupInput {
  teamAName: string;
  teamBName: string;
  overs: number;
  playersPerTeam: number;
}

export function validateQuickMatchSetup(input: QuickMatchSetupInput): string | null {
  const teamA = input.teamAName.trim();
  const teamB = input.teamBName.trim();
  if (!teamA || !teamB) return 'Enter both team names to start scoring.';
  if (teamA.toLowerCase() === teamB.toLowerCase()) return 'Team A and Team B must have different names.';
  if (!Number.isInteger(input.overs) || input.overs < 1 || input.overs > 50) {
    return 'Overs per innings must be between 1 and 50.';
  }
  if (!Number.isInteger(input.playersPerTeam) || input.playersPerTeam < 2 || input.playersPerTeam > 15) {
    return 'Players per team must be between 2 and 15.';
  }
  return null;
}

export interface TournamentSetupInput {
  name: string;
  teamNames: string[];
  overs: number;
}

export function validateTournamentSetup(input: TournamentSetupInput): string | null {
  if (!input.name.trim()) return 'Give the tournament a name.';
  const names = input.teamNames.map((team) => team.trim()).filter(Boolean);
  if (names.length < 2) return 'Add at least two teams.';
  if (new Set(names.map((team) => team.toLowerCase())).size !== names.length) {
    return 'Each team name needs to be different.';
  }
  if (!Number.isInteger(input.overs) || input.overs < 1 || input.overs > 50) {
    return 'Overs per innings must be between 1 and 50.';
  }
  return null;
}
