export type TeamSide = "A" | "B";

export type MatchStatus =
  | "DRAFT"
  | "LIVE"
  | "PAUSED"
  | "INNINGS_BREAK"
  | "COMPLETED"
  | "ABANDONED"
  | "CANCELLED";

export type Visibility = "PRIVATE" | "UNLISTED" | "PUBLIC";

export type DismissalType =
  | "BOWLED"
  | "CAUGHT"
  | "LBW"
  | "STUMPED"
  | "RUN_OUT"
  | "HIT_WICKET"
  | "RETIRED"
  | "OBSTRUCTING";

export type Celebration =
  | "NONE"
  | "FOUR"
  | "SIX"
  | "WICKET"
  | "WIDE"
  | "NO_BALL"
  | "MILESTONE"
  | "RESULT"
  | "CORRECTION";

export type ChipKind =
  | "dot"
  | "run"
  | "four"
  | "six"
  | "wicket"
  | "wide"
  | "noball"
  | "bye"
  | "legbye"
  | "penalty";

export interface Rules {
  ballsPerOver: number;
  oversPerInnings: number;
  squadSize: number;
  maxWickets: number;
  wideRuns: number;
  noBallRuns: number;
  freeHit: boolean;
  lastBatterStands: boolean;
  points: { win: number; loss: number; tie: number; noResult: number };
}

export interface Player {
  id: string;
  name: string;
  team: TeamSide;
  battingOrder: number;
}

export interface DeliveryInput {
  batRuns: number;
  boundary: "FOUR" | "SIX" | null;
  extras: {
    wide: number;
    noBall: number;
    bye: number;
    legBye: number;
    penalty: number;
  };
  dismissal: { type: DismissalType; playerId: string } | null;
}

export interface StoredEvent {
  id: string;
  type:
    | "START_INNINGS"
    | "DELIVERY"
    | "SWAP_STRIKE"
    | "SET_BATTER"
    | "SET_BOWLER"
    | "END_INNINGS"
    | "ADJUST"
    | "SET_TARGET"
    | "FINALIZE"
    | "PAUSE"
    | "RESUME"
    | "REOPEN"
    | "ABANDON";
  auto?: boolean;
  causeId?: string;
  batting?: TeamSide;
  strikerId?: string;
  nonStrikerId?: string;
  bowlerId?: string;
  delivery?: DeliveryInput;
  corrects?: string;
  role?: "striker" | "nonStriker";
  playerId?: string;
  reason?: string;
  runsDelta?: number;
  wicketsDelta?: number;
  target?: number;
  winner?: TeamSide | "TIE" | "NO_RESULT";
  margin?: string;
}

export interface Signal {
  eventId: string;
  celebration: Celebration;
  chip: string;
  milestone: 50 | 100 | null;
  label: string;
}

export interface MatchRecord {
  id: string;
  publicId: string;
  previousPublicIds: string[];
  scorerKey: string;
  title: string;
  teamA: string;
  teamB: string;
  venue: string;
  tossWinner: TeamSide | null;
  tossDecision: "bat" | "bowl" | null;
  rules: Rules;
  players: Player[];
  events: StoredEvent[];
  voided: string[];
  version: number;
  visibility: Visibility;
  tournamentId: string | null;
  status: MatchStatus;
  lastSignal: Signal | null;
  receipts: Record<string, { hash: string; version: number }>;
  audit: AuditEntry[];
  createdAt: string;
  updatedAt: string;
  archived: boolean;
}

export interface AuditEntry {
  id: string;
  at: string;
  actor: "admin" | "scorer";
  action: string;
  reason?: string;
  summary: string;
}

export interface Registration {
  id: string;
  responseId: string;
  name: string;
  phone?: string;
  team?: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  createdAt: string;
}

export interface Tournament {
  id: string;
  name: string;
  slug: string;
  format: "ROUND_ROBIN" | "KNOCKOUT" | "CUSTOM";
  visibility: Visibility;
  venue: string;
  teamNames: string[];
  registrations: Registration[];
  formSecret: string | null;
  points: { win: number; loss: number; tie: number; noResult: number };
  createdAt: string;
  updatedAt: string;
}

export interface Database {
  adminToken: string;
  claimed: boolean;
  tournaments: Tournament[];
  matches: MatchRecord[];
}

export type Command =
  | { type: "START_INNINGS"; batting: TeamSide; strikerId?: string; nonStrikerId?: string; bowlerId?: string }
  | { type: "RECORD_DELIVERY"; delivery: DeliveryInput }
  | { type: "UNDO" }
  | { type: "SWAP_STRIKE" }
  | { type: "SELECT_BATTER"; playerId: string; role: "striker" | "nonStriker" }
  | { type: "SELECT_BOWLER"; playerId?: string; name?: string }
  | { type: "RENAME_PLAYER"; playerId: string; name: string }
  | { type: "END_INNINGS"; reason?: string }
  | { type: "MANUAL_SCORE_ADJUSTMENT"; runsDelta: number; wicketsDelta: number; reason: string }
  | { type: "SET_TARGET"; target: number; reason: string }
  | { type: "FINALIZE_RESULT"; winner: TeamSide | "TIE" | "NO_RESULT"; reason?: string }
  | { type: "PAUSE"; reason?: string }
  | { type: "RESUME" }
  | { type: "REOPEN"; reason: string }
  | { type: "ABANDON"; reason: string }
  | { type: "CORRECT_DELIVERY"; targetEventId: string; delivery: DeliveryInput; reason?: string };

export interface BatterFigure {
  playerId: string;
  name: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  status: "yet" | "batting" | "out" | "retired";
  dismissal?: string;
  onStrike: boolean;
  strikeRate: number | null;
}

export interface BowlerFigure {
  playerId: string;
  name: string;
  legalBalls: number;
  maidens: number;
  runs: number;
  wickets: number;
  wides: number;
  noBalls: number;
  economy: number | null;
  line: string;
}

export interface BallChip {
  id: string;
  label: string;
  kind: ChipKind;
  text: string;
  overIndex: number;
  accessibleLabel: string;
}

export interface InningsView {
  number: number;
  batting: TeamSide;
  bowling: TeamSide;
  battingName: string;
  bowlingName: string;
  runs: number;
  wickets: number;
  legalBalls: number;
  oversDisplay: string;
  extras: { wide: number; noBall: number; bye: number; legBye: number; penalty: number; total: number };
  batters: BatterFigure[];
  bowlers: BowlerFigure[];
  strikerId: string | null;
  nonStrikerId: string | null;
  bowlerId: string | null;
  fallOfWickets: { score: string; name: string; over: string }[];
  closed: boolean;
  target: number | null;
  partial: boolean;
  partnership: { runs: number; balls: number };
  balls: BallChip[];
}

export interface ChaseView {
  target: number;
  need: number;
  ballsLeft: number | null;
  requiredRate: number | null;
}

export interface MatchView {
  status: MatchStatus;
  innings: InningsView[];
  current: InningsView | null;
  score: { runs: number; wickets: number; legalBalls: number; oversDisplay: string };
  crr: number | null;
  chase: ChaseView | null;
  striker: BatterFigure | null;
  nonStriker: BatterFigure | null;
  bowler: BowlerFigure | null;
  thisOver: BallChip[];
  recentBalls: BallChip[];
  allBalls: BallChip[];
  commentary: { id: string; text: string }[];
  result: { winner: TeamSide | "TIE" | "NO_RESULT"; text: string; margin: string } | null;
  freeHit: boolean;
  promptBowler: boolean;
  autoCloseSuppressed: boolean;
  battingTeamName: string;
  bowlingTeamName: string;
  partial: boolean;
}

export interface PublicMatch {
  publicId: string;
  version: number;
  title: string;
  teamA: string;
  teamB: string;
  venue: string;
  status: MatchStatus;
  rules: Pick<Rules, "ballsPerOver" | "oversPerInnings" | "wideRuns" | "noBallRuns" | "freeHit">;
  toss: string | null;
  inningsNumber: number;
  battingTeamName: string;
  bowlingTeamName: string;
  score: MatchView["score"];
  crr: number | null;
  chase: ChaseView | null;
  striker: BatterFigure | null;
  nonStriker: BatterFigure | null;
  bowler: BowlerFigure | null;
  thisOver: BallChip[];
  recentBalls: BallChip[];
  commentary: { id: string; text: string }[];
  innings: InningsView[];
  result: MatchView["result"];
  lastSignal: Signal | null;
  updatedAt: string;
  partial: boolean;
  freeHit: boolean;
}
