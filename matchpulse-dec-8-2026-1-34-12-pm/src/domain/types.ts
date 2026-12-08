export type MatchStatus =
  | 'DRAFT'
  | 'SCHEDULED'
  | 'LIVE'
  | 'PAUSED'
  | 'INNINGS_BREAK'
  | 'COMPLETED'
  | 'ABANDONED';

export type ScoringMode = 'DETAILED' | 'QUICK';

export type PublicationVisibility = 'PRIVATE' | 'UNLISTED' | 'PUBLIC';

export type DismissalType =
  | 'BOWLED'
  | 'CAUGHT'
  | 'LBW'
  | 'RUN_OUT'
  | 'STUMPED'
  | 'HIT_WICKET'
  | 'RETIRED_OUT';

export type CelebrationKind =
  | 'NONE'
  | 'FOUR'
  | 'SIX'
  | 'WICKET'
  | 'FIFTY'
  | 'HUNDRED'
  | 'MATCH_END'
  | 'CORRECTION';

export interface Ruleset {
  oversPerInnings: number;
  ballsPerOver: number;
  wideRuns: number;
  noBallRuns: number;
  freeHitOnNoBall: boolean;
  maxWickets: number;
  lastBatterStands: boolean;
  label: string;
}

export interface Player {
  id: string;
  name: string;
  shortName: string;
  role: 'Batter' | 'Bowler' | 'All-rounder' | 'Wicketkeeper';
  jerseyNumber?: number;
}

export interface Team {
  id: string;
  name: string;
  shortName: string;
  accentColor: string;
  players: Player[];
}

export interface ExtrasInput {
  wide: number;
  noBall: number;
  bye: number;
  legBye: number;
  penalty: number;
}

export interface DismissalInput {
  type: DismissalType;
  dismissedBatterId: string;
  fielderName?: string;
  nextBatterId?: string;
}

export interface DeliveryInput {
  batRuns: number;
  extras: ExtrasInput;
  completedRuns: number;
  boundary: 'NONE' | 'FOUR' | 'SIX';
  dismissal: DismissalInput | null;
  note?: string;
}

export interface DeliveryEvent {
  id: string;
  sequence: number;
  inningsNumber: 1 | 2;
  timestamp: string;
  strikerId: string;
  nonStrikerId: string;
  bowlerId: string;
  input: DeliveryInput;
  isEdited?: boolean;
  isVoided?: boolean;
  editReason?: string;
  originalChip?: string;
  overNumber?: number;
  ballInOver?: number;
}

export interface ManualAdjustment {
  id: string;
  inningsNumber: 1 | 2;
  deltaRuns: number;
  deltaWickets: number;
  reason: string;
  timestamp: string;
}

export interface InningsState {
  number: 1 | 2;
  battingTeamId: string;
  bowlingTeamId: string;
  openerStrikerId: string;
  openerNonStrikerId: string;
  openingBowlerId: string;
  activeStrikerId: string;
  activeNonStrikerId: string;
  activeBowlerId: string;
  status: 'LIVE' | 'COMPLETED';
  target?: number;
  partialData?: boolean;
}

export interface AuditEntry {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  before: string;
  after: string;
  reason: string;
  version: number;
}

export interface LatestEventDescriptor {
  id: string;
  version: number;
  kind: 'DELIVERY' | 'CORRECTION' | 'ADJUSTMENT' | 'STATUS';
  celebration: CelebrationKind;
  chip: string;
  headline: string;
  subline: string;
  timestamp: string;
}

export interface MatchRecord {
  id: string;
  publicId: string;
  tournamentId: string | null;
  tournamentName?: string;
  matchLabel: string;
  venue: string;
  scheduledAt: string;
  status: MatchStatus;
  mode: ScoringMode;
  visibility: PublicationVisibility;
  publishedAt?: string;
  tossSummary?: string;
  rules: Ruleset;
  teamA: Team;
  teamB: Team;
  innings: InningsState[];
  currentInningsIndex: number;
  events: DeliveryEvent[];
  adjustments: ManualAdjustment[];
  auditLog: AuditEntry[];
  version: number;
  resultSummary?: string;
  winnerTeamId?: string | null;
  playerOfMatchId?: string | null;
  latestEvent: LatestEventDescriptor | null;
}

export interface BatterStat {
  playerId: string;
  name: string;
  shortName: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  strikeRate: number;
  isOut: boolean;
  dismissalText: string;
  isStriker: boolean;
  isNonStriker: boolean;
  didBat: boolean;
}

export interface BowlerStat {
  playerId: string;
  name: string;
  shortName: string;
  legalBalls: number;
  oversDisplay: string;
  maidens: number;
  runsConceded: number;
  wickets: number;
  economy: number;
  isCurrent: boolean;
}

export interface FallOfWicket {
  wicketNumber: number;
  runs: number;
  oversDisplay: string;
  batterName: string;
  dismissalText: string;
}

export interface BallChipView {
  eventId: string;
  sequence: number;
  overBallLabel: string;
  chip: string;
  tone: 'dot' | 'run' | 'four' | 'six' | 'wicket' | 'extra';
  accessibleLabel: string;
  commentary: string;
  bowlerName: string;
  batterName: string;
  runsTotal: number;
  isLegal: boolean;
  isEdited: boolean;
}

export interface OverGroup {
  overNumber: number;
  bowlerName: string;
  runsInOver: number;
  wicketsInOver: number;
  balls: BallChipView[];
}

export interface ProjectedInnings {
  number: 1 | 2;
  battingTeam: Team;
  bowlingTeam: Team;
  runs: number;
  wickets: number;
  legalBalls: number;
  oversDisplay: string;
  crr: number;
  extrasTotal: number;
  extrasBreakdown: ExtrasInput;
  striker: BatterStat | null;
  nonStriker: BatterStat | null;
  currentBowler: BowlerStat | null;
  batters: BatterStat[];
  bowlers: BowlerStat[];
  fallOfWickets: FallOfWicket[];
  partnershipRuns: number;
  partnershipBalls: number;
  currentOverBalls: BallChipView[];
  overs: OverGroup[];
  recentBalls: BallChipView[];
  isFreeHit: boolean;
  awaitingBowlerChange: boolean;
  availableNextBatters: Player[];
  availableBowlers: Player[];
  target?: number;
  runsNeeded?: number;
  ballsRemaining?: number;
  requiredRunRate?: number;
  partialData: boolean;
}

export interface TournamentRegistration {
  id: string;
  externalResponseId?: string;
  source: 'GOOGLE_FORM' | 'MANUAL';
  playerName: string;
  role: Player['role'];
  preferredTeam: string;
  submittedAt: string;
  status: 'PENDING' | 'APPROVED' | 'DUPLICATE' | 'REJECTED';
  assignedTeamId?: string;
}

export interface StandingRow {
  teamId: string;
  teamName: string;
  shortName: string;
  accentColor: string;
  played: number;
  won: number;
  lost: number;
  tied: number;
  noResult: number;
  points: number;
  nrr: number;
  form: ('W' | 'L' | 'T' | 'N')[];
}

export interface GeneratedFixture {
  id: string;
  round: number;
  matchNumber: number;
  teamA: Team;
  teamB: Team;
  slotLabel: string;
  venue: string;
}

export interface Tournament {
  id: string;
  slug: string;
  name: string;
  season: string;
  location: string;
  formatLabel: string;
  status: 'LIVE' | 'UPCOMING' | 'COMPLETED';
  oversPerInnings: number;
  teams: Team[];
  registrations: TournamentRegistration[];
  googleFormConnected: boolean;
  lastFormSyncAt: string;
}
