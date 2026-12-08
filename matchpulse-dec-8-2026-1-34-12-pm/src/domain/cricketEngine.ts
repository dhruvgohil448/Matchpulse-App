import type {
  BallChipView,
  BatterStat,
  BowlerStat,
  CelebrationKind,
  DeliveryEvent,
  DeliveryInput,
  DismissalType,
  ExtrasInput,
  FallOfWicket,
  GeneratedFixture,
  InningsState,
  MatchRecord,
  OverGroup,
  Player,
  ProjectedInnings,
  Ruleset,
  ScoringMode,
  StandingRow,
  Team,
} from './types';

export const DEFAULT_RULESET: Ruleset = {
  oversPerInnings: 10,
  ballsPerOver: 6,
  wideRuns: 1,
  noBallRuns: 1,
  freeHitOnNoBall: true,
  maxWickets: 10,
  lastBatterStands: false,
  label: '10 Overs · Standard Local Rules',
};

export function formatOvers(legalBalls: number, ballsPerOver = 6): string {
  const safeBalls = Math.max(0, Math.floor(legalBalls));
  const completedOvers = Math.floor(safeBalls / ballsPerOver);
  const remainder = safeBalls % ballsPerOver;
  return `${completedOvers}.${remainder}`;
}

export function calculateRunRate(runs: number, legalBalls: number, ballsPerOver = 6): number {
  if (legalBalls <= 0) return 0;
  return Number(((runs * ballsPerOver) / legalBalls).toFixed(2));
}

export function isLegalDelivery(input: DeliveryInput): boolean {
  return input.extras.wide === 0 && input.extras.noBall === 0;
}

export function isBowlerCreditedWicket(type: DismissalType): boolean {
  return type === 'BOWLED' || type === 'CAUGHT' || type === 'LBW' || type === 'STUMPED' || type === 'HIT_WICKET';
}

export function getTotalRunsForDelivery(input: DeliveryInput): number {
  return (
    input.batRuns +
    input.extras.wide +
    input.extras.noBall +
    input.extras.bye +
    input.extras.legBye +
    input.extras.penalty
  );
}

export function formatChip(input: DeliveryInput): { chip: string; tone: BallChipView['tone'] } {
  if (input.dismissal) {
    const total = getTotalRunsForDelivery(input);
    if (input.extras.wide > 0) return { chip: 'Wd+W', tone: 'wicket' };
    if (input.extras.noBall > 0) return { chip: 'Nb+W', tone: 'wicket' };
    return { chip: total > 0 ? `W+${total}` : 'W', tone: 'wicket' };
  }
  if (input.extras.wide > 0) {
    const extraRun = input.extras.wide - 1 + input.completedRuns;
    return { chip: extraRun > 0 ? `Wd+${extraRun}` : 'Wd', tone: 'extra' };
  }
  if (input.extras.noBall > 0) {
    const scored = input.batRuns + input.extras.bye + input.extras.legBye;
    return { chip: scored > 0 ? `Nb+${scored}` : 'Nb', tone: 'extra' };
  }
  if (input.extras.bye > 0) {
    return { chip: `B${input.extras.bye}`, tone: 'extra' };
  }
  if (input.extras.legBye > 0) {
    return { chip: `LB${input.extras.legBye}`, tone: 'extra' };
  }
  if (input.extras.penalty > 0) {
    return { chip: `P${input.extras.penalty}`, tone: 'extra' };
  }
  if (input.boundary === 'SIX') return { chip: '6', tone: 'six' };
  if (input.boundary === 'FOUR') return { chip: '4', tone: 'four' };
  if (input.batRuns === 0) return { chip: '0', tone: 'dot' };
  return { chip: String(input.batRuns), tone: 'run' };
}

export function formatDismissalText(
  dismissal: NonNullable<DeliveryInput['dismissal']>,
  bowlerShortName: string
): string {
  switch (dismissal.type) {
    case 'BOWLED':
      return `b ${bowlerShortName}`;
    case 'CAUGHT':
      return dismissal.fielderName
        ? `c ${dismissal.fielderName} b ${bowlerShortName}`
        : `c & b ${bowlerShortName}`;
    case 'LBW':
      return `lbw b ${bowlerShortName}`;
    case 'STUMPED':
      return dismissal.fielderName
        ? `st ${dismissal.fielderName} b ${bowlerShortName}`
        : `st b ${bowlerShortName}`;
    case 'RUN_OUT':
      return dismissal.fielderName ? `run out (${dismissal.fielderName})` : 'run out';
    case 'HIT_WICKET':
      return `hit wkt b ${bowlerShortName}`;
    case 'RETIRED_OUT':
      return 'retired out';
  }
}

export function formatBallCommentary(
  input: DeliveryInput,
  batterName: string,
  bowlerName: string
): string {
  if (input.note) return input.note;
  if (input.dismissal) {
    const label =
      input.dismissal.type === 'RUN_OUT'
        ? 'Run out!'
        : input.dismissal.type === 'BOWLED'
          ? 'Bowled!'
          : input.dismissal.type === 'CAUGHT'
            ? 'Caught!'
            : input.dismissal.type === 'LBW'
              ? 'LBW!'
              : input.dismissal.type === 'STUMPED'
                ? 'Stumped!'
                : 'Wicket!';
    return `${label} ${batterName} departs off ${bowlerName}`;
  }
  if (input.extras.wide > 0) {
    const total = getTotalRunsForDelivery(input);
    return total > 1 ? `Wide + ${total - 1} run${total - 1 > 1 ? 's' : ''} — ${bowlerName}` : `Wide ball — ${bowlerName}`;
  }
  if (input.extras.noBall > 0) {
    return input.batRuns > 0
      ? `No-ball! ${batterName} scores ${input.batRuns} — Free hit next`
      : `No-ball — ${bowlerName}, free hit coming up`;
  }
  if (input.extras.bye > 0) return `${input.extras.bye} bye${input.extras.bye > 1 ? 's' : ''}`;
  if (input.extras.legBye > 0) return `${input.extras.legBye} leg bye${input.extras.legBye > 1 ? 's' : ''}`;
  if (input.extras.penalty > 0) return `${input.extras.penalty} penalty runs awarded`;
  if (input.boundary === 'SIX') return `SIX — ${batterName} launches ${bowlerName} over the ropes`;
  if (input.boundary === 'FOUR') return `FOUR — ${batterName} finds the boundary off ${bowlerName}`;
  if (input.batRuns === 0) return `Dot ball — ${bowlerName} keeps ${batterName} quiet`;
  return `${input.batRuns} run${input.batRuns > 1 ? 's' : ''} — ${batterName}`;
}

export function getTeamById(match: MatchRecord, teamId: string): Team {
  return match.teamA.id === teamId ? match.teamA : match.teamB;
}

export function getPlayerById(team: Team, playerId: string): Player | undefined {
  return team.players.find((p) => p.id === playerId);
}

export function projectInnings(match: MatchRecord, inningsNumber: 1 | 2): ProjectedInnings | null {
  const innings = match.innings.find((i) => i.number === inningsNumber);
  if (!innings) return null;

  const battingTeam = getTeamById(match, innings.battingTeamId);
  const bowlingTeam = getTeamById(match, innings.bowlingTeamId);
  const ballsPerOver = match.rules.ballsPerOver;

  const batterMap = new Map<string, BatterStat>();
  for (const p of battingTeam.players) {
    batterMap.set(p.id, {
      playerId: p.id,
      name: p.name,
      shortName: p.shortName,
      runs: 0,
      balls: 0,
      fours: 0,
      sixes: 0,
      strikeRate: 0,
      isOut: false,
      dismissalText: 'not out',
      isStriker: false,
      isNonStriker: false,
      didBat: false,
    });
  }

  const bowlerMap = new Map<string, BowlerStat>();
  for (const p of bowlingTeam.players) {
    bowlerMap.set(p.id, {
      playerId: p.id,
      name: p.name,
      shortName: p.shortName,
      legalBalls: 0,
      oversDisplay: '0.0',
      maidens: 0,
      runsConceded: 0,
      wickets: 0,
      economy: 0,
      isCurrent: false,
    });
  }

  let strikerId = innings.openerStrikerId;
  let nonStrikerId = innings.openerNonStrikerId;
  let currentBowlerId = innings.openingBowlerId;

  const markDidBat = (id: string) => {
    const b = batterMap.get(id);
    if (b) b.didBat = true;
  };
  markDidBat(strikerId);
  markDidBat(nonStrikerId);

  let totalRuns = 0;
  let totalWickets = 0;
  let legalBalls = 0;
  let partnershipRuns = 0;
  let partnershipBalls = 0;
  let isFreeHit = false;
  let awaitingBowlerChange = false;

  const extrasBreakdown: ExtrasInput = {
    wide: 0,
    noBall: 0,
    bye: 0,
    legBye: 0,
    penalty: 0,
  };

  const fallOfWickets: FallOfWicket[] = [];
  const overGroupsMap = new Map<number, OverGroup>();
  const allBallChips: BallChipView[] = [];

  const activeEvents = match.events
    .filter((e) => e.inningsNumber === inningsNumber && !e.isVoided)
    .sort((a, b) => a.sequence - b.sequence);

  // Track runs conceded per over for maiden detection
  const overBowlerRuns = new Map<number, { bowlerId: string; runs: number; legalCount: number }>();

  for (const evt of activeEvents) {
    const evStrikerId = evt.strikerId || strikerId;
    const evNonStrikerId = evt.nonStrikerId || nonStrikerId;
    const evBowlerId = evt.bowlerId || currentBowlerId;

    strikerId = evStrikerId;
    nonStrikerId = evNonStrikerId;
    currentBowlerId = evBowlerId;
    markDidBat(strikerId);
    markDidBat(nonStrikerId);

    const legal = isLegalDelivery(evt.input);
    const overIndex = Math.floor(legalBalls / ballsPerOver);
    const ballNumberInOver = (legalBalls % ballsPerOver) + (legal ? 1 : 0);
    const overDisplayNum = overIndex + 1;

    if (legal) {
      legalBalls += 1;
    }

    const runsThisBall = getTotalRunsForDelivery(evt.input);
    totalRuns += runsThisBall;
    partnershipRuns += runsThisBall;
    if (legal) partnershipBalls += 1;

    extrasBreakdown.wide += evt.input.extras.wide;
    extrasBreakdown.noBall += evt.input.extras.noBall;
    extrasBreakdown.bye += evt.input.extras.bye;
    extrasBreakdown.legBye += evt.input.extras.legBye;
    extrasBreakdown.penalty += evt.input.extras.penalty;

    const striker = batterMap.get(strikerId);
    const bowler = bowlerMap.get(evBowlerId);

    // Batter stats
    if (striker) {
      striker.runs += evt.input.batRuns;
      // Wide does not count as ball faced; legal balls and no-balls do
      if (evt.input.extras.wide === 0) {
        striker.balls += 1;
      }
      if (evt.input.boundary === 'FOUR') striker.fours += 1;
      if (evt.input.boundary === 'SIX') striker.sixes += 1;
    }

    // Bowler stats
    const bowlerRunsThisBall = evt.input.batRuns + evt.input.extras.wide + evt.input.extras.noBall;
    if (bowler) {
      if (legal) bowler.legalBalls += 1;
      bowler.runsConceded += bowlerRunsThisBall;
    }

    const ob = overBowlerRuns.get(overDisplayNum) ?? {
      bowlerId: evBowlerId,
      runs: 0,
      legalCount: 0,
    };
    ob.runs += bowlerRunsThisBall;
    if (legal) ob.legalCount += 1;
    overBowlerRuns.set(overDisplayNum, ob);

    // Free hit progression
    if (match.rules.freeHitOnNoBall && evt.input.extras.noBall > 0) {
      isFreeHit = true;
    } else if (legal) {
      isFreeHit = false;
    }

    // Dismissal handling
    let wicketCredited = false;
    if (evt.input.dismissal) {
      totalWickets += 1;
      const dismissedId = evt.input.dismissal.dismissedBatterId || strikerId;
      const dismissedBatter = batterMap.get(dismissedId);
      const dismissalText = formatDismissalText(
        evt.input.dismissal,
        bowler?.shortName ?? 'Bowler'
      );

      if (dismissedBatter) {
        dismissedBatter.isOut = true;
        dismissedBatter.dismissalText = dismissalText;
      }

      if (bowler && isBowlerCreditedWicket(evt.input.dismissal.type)) {
        bowler.wickets += 1;
        wicketCredited = true;
      }

      fallOfWickets.push({
        wicketNumber: totalWickets,
        runs: totalRuns,
        oversDisplay: formatOvers(legalBalls, ballsPerOver),
        batterName: dismissedBatter?.shortName ?? 'Batter',
        dismissalText,
      });

      partnershipRuns = 0;
      partnershipBalls = 0;

      // Replace dismissed batter with nextBatterId if provided
      const nextId = evt.input.dismissal.nextBatterId;
      if (nextId) {
        if (dismissedId === strikerId) {
          strikerId = nextId;
        } else if (dismissedId === nonStrikerId) {
          nonStrikerId = nextId;
        }
        markDidBat(nextId);
      }
    }

    // Strike rotation on odd completed runs
    if (evt.input.completedRuns % 2 === 1 && !evt.input.dismissal) {
      const tmp = strikerId;
      strikerId = nonStrikerId;
      nonStrikerId = tmp;
    }

    // Over completion rotation
    const completedOverNow = legal && legalBalls % ballsPerOver === 0;
    if (completedOverNow) {
      const tmp = strikerId;
      strikerId = nonStrikerId;
      nonStrikerId = tmp;
      awaitingBowlerChange = legalBalls < match.rules.oversPerInnings * ballsPerOver;
    } else {
      awaitingBowlerChange = false;
    }

    const { chip, tone } = formatChip(evt.input);
    const overBallLabel = `${overIndex}.${Math.max(1, ballNumberInOver)}`;
    const commentary = formatBallCommentary(
      evt.input,
      striker?.shortName ?? 'Batter',
      bowler?.shortName ?? 'Bowler'
    );

    const chipView: BallChipView = {
      eventId: evt.id,
      sequence: evt.sequence,
      overBallLabel,
      chip,
      tone,
      accessibleLabel: `Over ${overBallLabel}, ${commentary}${evt.isEdited ? ', edited' : ''}`,
      commentary,
      bowlerName: bowler?.shortName ?? 'Bowler',
      batterName: striker?.shortName ?? 'Batter',
      runsTotal: runsThisBall,
      isLegal: legal,
      isEdited: Boolean(evt.isEdited),
    };

    allBallChips.push(chipView);

    const group = overGroupsMap.get(overDisplayNum) ?? {
      overNumber: overDisplayNum,
      bowlerName: bowler?.shortName ?? 'Bowler',
      runsInOver: 0,
      wicketsInOver: 0,
      balls: [],
    };
    group.runsInOver += runsThisBall;
    if (evt.input.dismissal || wicketCredited) {
      group.wicketsInOver += 1;
    }
    group.balls.push(chipView);
    overGroupsMap.set(overDisplayNum, group);
  }

  // Apply explicit UI strike / bowler overrides stored on innings state
  if (innings.activeStrikerId && batterMap.has(innings.activeStrikerId)) {
    strikerId = innings.activeStrikerId;
    markDidBat(strikerId);
  }
  if (innings.activeNonStrikerId && batterMap.has(innings.activeNonStrikerId)) {
    nonStrikerId = innings.activeNonStrikerId;
    markDidBat(nonStrikerId);
  }
  if (innings.activeBowlerId && bowlerMap.has(innings.activeBowlerId)) {
    currentBowlerId = innings.activeBowlerId;
    // If scorer already switched to a new bowler after over boundary
    if (activeEvents.length > 0 && awaitingBowlerChange) {
      const lastEvt = activeEvents[activeEvents.length - 1];
      if (lastEvt.bowlerId !== currentBowlerId) {
        awaitingBowlerChange = false;
      }
    }
  }

  // Apply manual score adjustments
  const inningsAdjustments = match.adjustments.filter((a) => a.inningsNumber === inningsNumber);
  for (const adj of inningsAdjustments) {
    totalRuns = Math.max(0, totalRuns + adj.deltaRuns);
    totalWickets = Math.max(0, Math.min(match.rules.maxWickets, totalWickets + adj.deltaWickets));
  }

  // Compute maidens
  for (const ob of overBowlerRuns.values()) {
    if (ob.legalCount === ballsPerOver && ob.runs === 0) {
      const b = bowlerMap.get(ob.bowlerId);
      if (b) b.maidens += 1;
    }
  }

  // Finalize batter & bowler derived figures
  const batters: BatterStat[] = [];
  for (const b of batterMap.values()) {
    b.strikeRate = b.balls > 0 ? Number(((b.runs / b.balls) * 100).toFixed(1)) : 0;
    b.isStriker = !b.isOut && b.playerId === strikerId;
    b.isNonStriker = !b.isOut && b.playerId === nonStrikerId;
    batters.push(b);
  }

  const bowlers: BowlerStat[] = [];
  for (const bw of bowlerMap.values()) {
    bw.oversDisplay = formatOvers(bw.legalBalls, ballsPerOver);
    bw.economy = calculateRunRate(bw.runsConceded, bw.legalBalls, ballsPerOver);
    bw.isCurrent = bw.playerId === currentBowlerId;
    bowlers.push(bw);
  }

  const overs = Array.from(overGroupsMap.values()).sort((a, b) => b.overNumber - a.overNumber);

  // Current over balls: if we are mid-over, show current over; if at exact over boundary, show last completed over until next delivery
  const activeOverNumber =
    legalBalls > 0 && legalBalls % ballsPerOver === 0
      ? Math.floor(legalBalls / ballsPerOver)
      : Math.floor(legalBalls / ballsPerOver) + 1;
  const currentOverBalls = overGroupsMap.get(activeOverNumber)?.balls ?? [];

  const extrasTotal =
    extrasBreakdown.wide +
    extrasBreakdown.noBall +
    extrasBreakdown.bye +
    extrasBreakdown.legBye +
    extrasBreakdown.penalty;

  const maxBalls = match.rules.oversPerInnings * ballsPerOver;
  const ballsRemaining = Math.max(0, maxBalls - legalBalls);

  let runsNeeded: number | undefined;
  let requiredRunRate: number | undefined;
  if (innings.target !== undefined) {
    runsNeeded = Math.max(0, innings.target - totalRuns);
    requiredRunRate = ballsRemaining > 0 ? calculateRunRate(runsNeeded, ballsRemaining, ballsPerOver) : 0;
  }

  const availableNextBatters = battingTeam.players.filter((p) => {
    const st = batterMap.get(p.id);
    return st && !st.isOut && p.id !== strikerId && p.id !== nonStrikerId;
  });

  const availableBowlers = bowlingTeam.players;

  return {
    number: inningsNumber,
    battingTeam,
    bowlingTeam,
    runs: totalRuns,
    wickets: totalWickets,
    legalBalls,
    oversDisplay: formatOvers(legalBalls, ballsPerOver),
    crr: calculateRunRate(totalRuns, legalBalls, ballsPerOver),
    extrasTotal,
    extrasBreakdown,
    striker: batterMap.get(strikerId) ?? null,
    nonStriker: batterMap.get(nonStrikerId) ?? null,
    currentBowler: bowlerMap.get(currentBowlerId) ?? null,
    batters,
    bowlers,
    fallOfWickets,
    partnershipRuns,
    partnershipBalls,
    currentOverBalls,
    overs,
    recentBalls: allBallChips.slice(-18).reverse(),
    isFreeHit,
    awaitingBowlerChange,
    availableNextBatters,
    availableBowlers,
    target: innings.target,
    runsNeeded,
    ballsRemaining,
    requiredRunRate,
    partialData: Boolean(innings.partialData || match.mode === 'QUICK' || inningsAdjustments.length > 0),
  };
}

export function getActiveProjection(match: MatchRecord): ProjectedInnings | null {
  const activeInnings = match.innings[match.currentInningsIndex];
  if (!activeInnings) return null;
  return projectInnings(match, activeInnings.number);
}

function resolvePostDeliveryActivePlayers(
  match: MatchRecord,
  innings: InningsState,
  input: DeliveryInput,
  prevLegalBalls: number
): { strikerId: string; nonStrikerId: string } {
  let strikerId = innings.activeStrikerId;
  let nonStrikerId = innings.activeNonStrikerId;

  if (input.dismissal) {
    const dismissedId = input.dismissal.dismissedBatterId || strikerId;
    const nextId = input.dismissal.nextBatterId;
    if (nextId) {
      if (dismissedId === strikerId) strikerId = nextId;
      else if (dismissedId === nonStrikerId) nonStrikerId = nextId;
    }
  } else if (input.completedRuns % 2 === 1) {
    [strikerId, nonStrikerId] = [nonStrikerId, strikerId];
  }

  const legal = isLegalDelivery(input);
  const nextLegalBalls = prevLegalBalls + (legal ? 1 : 0);
  if (legal && nextLegalBalls % match.rules.ballsPerOver === 0) {
    [strikerId, nonStrikerId] = [nonStrikerId, strikerId];
  }

  return { strikerId, nonStrikerId };
}

export function recordDelivery(match: MatchRecord, input: DeliveryInput): MatchRecord {
  if (match.status === 'COMPLETED' || match.status === 'ABANDONED') {
    return match;
  }

  const activeInnings = match.innings[match.currentInningsIndex];
  if (!activeInnings) return match;

  const beforeProj = projectInnings(match, activeInnings.number);
  if (!beforeProj) return match;

  const nextSequence =
    match.events.length > 0 ? Math.max(...match.events.map((e) => e.sequence)) + 1 : 1;
  const nextVersion = match.version + 1;
  const now = new Date().toISOString();

  // Auto-select next batter on wicket if caller omitted nextBatterId
  let normalizedInput: DeliveryInput = input;
  if (input.dismissal && !input.dismissal.nextBatterId) {
    const fallbackNext = beforeProj.availableNextBatters[0]?.id;
    normalizedInput = {
      ...input,
      dismissal: {
        ...input.dismissal,
        nextBatterId: fallbackNext,
      },
    };
  }

  const newEvent: DeliveryEvent = {
    id: `evt_${nextVersion}_${nextSequence}`,
    sequence: nextSequence,
    inningsNumber: activeInnings.number,
    timestamp: now,
    strikerId: activeInnings.activeStrikerId,
    nonStrikerId: activeInnings.activeNonStrikerId,
    bowlerId: activeInnings.activeBowlerId,
    input: normalizedInput,
  };

  const { strikerId, nonStrikerId } = resolvePostDeliveryActivePlayers(
    match,
    activeInnings,
    normalizedInput,
    beforeProj.legalBalls
  );

  const updatedInningsList = match.innings.map((inn, idx) =>
    idx === match.currentInningsIndex
      ? {
          ...inn,
          activeStrikerId: strikerId,
          activeNonStrikerId: nonStrikerId,
        }
      : inn
  );

  let nextMatch: MatchRecord = {
    ...match,
    status: 'LIVE',
    version: nextVersion,
    innings: updatedInningsList,
    events: [...match.events, newEvent],
  };

  const afterProj = projectInnings(nextMatch, activeInnings.number);
  if (!afterProj) return nextMatch;

  const maxBalls = match.rules.oversPerInnings * match.rules.ballsPerOver;
  const maxWickets = match.rules.lastBatterStands
    ? Math.min(match.rules.maxWickets, afterProj.battingTeam.players.length)
    : Math.min(match.rules.maxWickets, Math.max(1, afterProj.battingTeam.players.length - 1));

  const isAllOut = afterProj.wickets >= maxWickets;
  const isOversDone = afterProj.legalBalls >= maxBalls;
  const isChaseWon = activeInnings.target !== undefined && afterProj.runs >= activeInnings.target;

  // Determine celebration
  let celebration: CelebrationKind = 'NONE';
  const prevStrikerRuns = beforeProj.striker?.runs ?? 0;
  const nextStriker = afterProj.batters.find((b) => b.playerId === activeInnings.activeStrikerId);
  const nextStrikerRuns = nextStriker?.runs ?? 0;

  if (normalizedInput.dismissal) {
    celebration = 'WICKET';
  } else if (nextStrikerRuns >= 100 && prevStrikerRuns < 100 && normalizedInput.batRuns > 0) {
    celebration = 'HUNDRED';
  } else if (nextStrikerRuns >= 50 && prevStrikerRuns < 50 && normalizedInput.batRuns > 0) {
    celebration = 'FIFTY';
  } else if (normalizedInput.boundary === 'SIX') {
    celebration = 'SIX';
  } else if (normalizedInput.boundary === 'FOUR') {
    celebration = 'FOUR';
  }

  let status = nextMatch.status;
  let resultSummary = nextMatch.resultSummary;
  let winnerTeamId = nextMatch.winnerTeamId;

  if (activeInnings.number === 1 && (isAllOut || isOversDone)) {
    status = 'INNINGS_BREAK';
    nextMatch = {
      ...nextMatch,
      innings: nextMatch.innings.map((inn, idx) =>
        idx === nextMatch.currentInningsIndex ? { ...inn, status: 'COMPLETED' } : inn
      ),
    };
  } else if (activeInnings.number === 2 && (isChaseWon || isAllOut || isOversDone)) {
    status = 'COMPLETED';
    celebration = 'MATCH_END';
    const target = activeInnings.target ?? 0;
    const firstInningsRuns = target - 1;
    if (afterProj.runs >= target) {
      const wicketsLeft = Math.max(1, maxWickets - afterProj.wickets);
      const ballsLeft = Math.max(0, maxBalls - afterProj.legalBalls);
      resultSummary = `${afterProj.battingTeam.name} won by ${wicketsLeft} wicket${wicketsLeft > 1 ? 's' : ''}${ballsLeft > 0 ? ` (${ballsLeft} balls left)` : ''}`;
      winnerTeamId = afterProj.battingTeam.id;
    } else if (afterProj.runs === firstInningsRuns) {
      resultSummary = 'Match tied';
      winnerTeamId = null;
    } else {
      const margin = firstInningsRuns - afterProj.runs;
      resultSummary = `${afterProj.bowlingTeam.name} won by ${margin} run${margin > 1 ? 's' : ''}`;
      winnerTeamId = afterProj.bowlingTeam.id;
    }
    nextMatch = {
      ...nextMatch,
      innings: nextMatch.innings.map((inn, idx) =>
        idx === nextMatch.currentInningsIndex ? { ...inn, status: 'COMPLETED' } : inn
      ),
    };
  }

  const { chip } = formatChip(normalizedInput);
  const batterName = beforeProj.striker?.shortName ?? 'Batter';
  const bowlerName = beforeProj.currentBowler?.shortName ?? 'Bowler';

  const headline =
    celebration === 'MATCH_END'
      ? resultSummary ?? 'Match Completed'
      : celebration === 'WICKET'
        ? `WICKET · ${batterName}`
        : celebration === 'HUNDRED'
          ? `CENTURY · ${batterName} (${nextStrikerRuns})`
          : celebration === 'FIFTY'
            ? `FIFTY · ${batterName} (${nextStrikerRuns})`
            : celebration === 'SIX'
              ? `SIX · ${batterName}`
              : celebration === 'FOUR'
                ? `FOUR · ${batterName}`
                : formatBallCommentary(normalizedInput, batterName, bowlerName);

  return {
    ...nextMatch,
    status,
    resultSummary,
    winnerTeamId,
    latestEvent: {
      id: newEvent.id,
      version: nextVersion,
      kind: 'DELIVERY',
      celebration,
      chip,
      headline,
      subline: `${afterProj.battingTeam.shortName} ${afterProj.runs}/${afterProj.wickets} (${afterProj.oversDisplay})`,
      timestamp: now,
    },
  };
}

export function undoLastDelivery(match: MatchRecord): MatchRecord {
  const activeInnings = match.innings[match.currentInningsIndex];
  if (!activeInnings) return match;

  const activeEvents = match.events.filter(
    (e) => e.inningsNumber === activeInnings.number && !e.isVoided
  );
  if (activeEvents.length === 0) return match;

  const lastEvent = activeEvents[activeEvents.length - 1];
  const nextVersion = match.version + 1;
  const now = new Date().toISOString();

  const updatedEvents = match.events.map((e) =>
    e.id === lastEvent.id ? { ...e, isVoided: true } : e
  );

  const updatedInnings = match.innings.map((inn, idx) =>
    idx === match.currentInningsIndex
      ? {
          ...inn,
          status: 'LIVE' as const,
          activeStrikerId: lastEvent.strikerId,
          activeNonStrikerId: lastEvent.nonStrikerId,
          activeBowlerId: lastEvent.bowlerId,
        }
      : inn
  );

  const tempMatch: MatchRecord = {
    ...match,
    status: 'LIVE',
    resultSummary: undefined,
    winnerTeamId: undefined,
    version: nextVersion,
    innings: updatedInnings,
    events: updatedEvents,
  };

  const proj = projectInnings(tempMatch, activeInnings.number);
  const { chip: removedChip } = formatChip(lastEvent.input);

  return {
    ...tempMatch,
    auditLog: [
      {
        id: `aud_${nextVersion}`,
        timestamp: now,
        actor: 'Scorer',
        action: 'UNDO_DELIVERY',
        before: `Ball #${lastEvent.sequence} (${removedChip})`,
        after: 'Voided',
        reason: 'Scorer quick undo',
        version: nextVersion,
      },
      ...match.auditLog,
    ],
    latestEvent: {
      id: `undo_${nextVersion}`,
      version: nextVersion,
      kind: 'CORRECTION',
      celebration: 'CORRECTION',
      chip: 'Undo',
      headline: 'Last delivery undone',
      subline: proj
        ? `${proj.battingTeam.shortName} ${proj.runs}/${proj.wickets} (${proj.oversDisplay})`
        : 'Score reverted',
      timestamp: now,
    },
  };
}

export function correctDelivery(
  match: MatchRecord,
  eventId: string,
  replacement: DeliveryInput,
  reason: string
): MatchRecord {
  const target = match.events.find((e) => e.id === eventId && !e.isVoided);
  if (!target) return match;

  const { chip: oldChip } = formatChip(target.input);
  const { chip: newChip } = formatChip(replacement);
  const nextVersion = match.version + 1;
  const now = new Date().toISOString();

  const updatedEvents = match.events.map((e) =>
    e.id === eventId
      ? {
          ...e,
          input: replacement,
          isEdited: true,
          editReason: reason.trim() || 'Admin score correction',
          originalChip: e.originalChip ?? oldChip,
        }
      : e
  );

  const nextMatch: MatchRecord = {
    ...match,
    version: nextVersion,
    events: updatedEvents,
  };

  const proj = projectInnings(nextMatch, target.inningsNumber);

  return {
    ...nextMatch,
    auditLog: [
      {
        id: `aud_${nextVersion}`,
        timestamp: now,
        actor: 'Admin',
        action: 'CORRECT_DELIVERY',
        before: `Delivery #${target.sequence}: ${oldChip}`,
        after: `Delivery #${target.sequence}: ${newChip}`,
        reason: reason.trim() || 'Admin score correction',
        version: nextVersion,
      },
      ...match.auditLog,
    ],
    latestEvent: {
      id: `corr_${nextVersion}`,
      version: nextVersion,
      kind: 'CORRECTION',
      celebration: 'CORRECTION',
      chip: 'Edited',
      headline: 'Score corrected by admin',
      subline: proj
        ? `${proj.battingTeam.shortName} ${proj.runs}/${proj.wickets} (${proj.oversDisplay})`
        : 'Score updated',
      timestamp: now,
    },
  };
}

export function applyManualScoreAdjustment(
  match: MatchRecord,
  deltaRuns: number,
  deltaWickets: number,
  reason: string
): MatchRecord {
  const activeInnings = match.innings[match.currentInningsIndex];
  if (!activeInnings) return match;

  const nextVersion = match.version + 1;
  const now = new Date().toISOString();

  const nextMatch: MatchRecord = {
    ...match,
    version: nextVersion,
    adjustments: [
      ...match.adjustments,
      {
        id: `adj_${nextVersion}`,
        inningsNumber: activeInnings.number,
        deltaRuns,
        deltaWickets,
        reason: reason.trim() || 'Manual scoreboard adjustment',
        timestamp: now,
      },
    ],
  };

  const proj = projectInnings(nextMatch, activeInnings.number);

  return {
    ...nextMatch,
    auditLog: [
      {
        id: `aud_${nextVersion}`,
        timestamp: now,
        actor: 'Admin',
        action: 'MANUAL_SCORE_ADJUSTMENT',
        before: `Delta ${deltaRuns >= 0 ? '+' : ''}${deltaRuns} runs, ${deltaWickets >= 0 ? '+' : ''}${deltaWickets} wkts`,
        after: proj ? `${proj.runs}/${proj.wickets}` : 'Adjusted',
        reason: reason.trim() || 'Manual scoreboard adjustment',
        version: nextVersion,
      },
      ...match.auditLog,
    ],
    latestEvent: {
      id: `adj_${nextVersion}`,
      version: nextVersion,
      kind: 'ADJUSTMENT',
      celebration: 'CORRECTION',
      chip: 'Adj',
      headline: 'Scoreboard adjusted',
      subline: proj
        ? `${proj.battingTeam.shortName} ${proj.runs}/${proj.wickets} (${proj.oversDisplay})`
        : 'Manual update applied',
      timestamp: now,
    },
  };
}

export function swapStrike(match: MatchRecord): MatchRecord {
  const activeInnings = match.innings[match.currentInningsIndex];
  if (!activeInnings) return match;

  return {
    ...match,
    innings: match.innings.map((inn, idx) =>
      idx === match.currentInningsIndex
        ? {
            ...inn,
            activeStrikerId: inn.activeNonStrikerId,
            activeNonStrikerId: inn.activeStrikerId,
          }
        : inn
    ),
  };
}

export function selectOpeningBatters(match: MatchRecord, strikerId: string, nonStrikerId: string): MatchRecord {
  const activeInnings = match.innings[match.currentInningsIndex];
  if (!activeInnings || strikerId === nonStrikerId) return match;
  if (match.events.some((event) => event.inningsNumber === activeInnings.number && !event.isVoided)) return match;
  const battingTeam = getTeamById(match, activeInnings.battingTeamId);
  if (!battingTeam.players.some((player) => player.id === strikerId) || !battingTeam.players.some((player) => player.id === nonStrikerId)) return match;

  return {
    ...match,
    version: match.version + 1,
    innings: match.innings.map((innings, index) => index === match.currentInningsIndex
      ? {
          ...innings,
          openerStrikerId: strikerId,
          openerNonStrikerId: nonStrikerId,
          activeStrikerId: strikerId,
          activeNonStrikerId: nonStrikerId,
        }
      : innings),
  };
}

export function changeBowler(match: MatchRecord, bowlerId: string): MatchRecord {
  const activeInnings = match.innings[match.currentInningsIndex];
  if (!activeInnings) return match;

  return {
    ...match,
    innings: match.innings.map((inn, idx) =>
      idx === match.currentInningsIndex ? { ...inn, activeBowlerId: bowlerId } : inn
    ),
  };
}

export function startSecondInnings(
  match: MatchRecord,
  openingPlayers?: { strikerId: string; nonStrikerId: string; bowlerId: string }
): MatchRecord {
  const firstInnings = match.innings[0];
  if (!firstInnings) return match;

  const firstProj = projectInnings(match, 1);
  if (!firstProj) return match;

  const battingTeam = getTeamById(match, firstInnings.bowlingTeamId);
  const bowlingTeam = getTeamById(match, firstInnings.battingTeamId);

  const isBatter = (id: string) => battingTeam.players.some((player) => player.id === id);
  const isBowler = (id: string) => bowlingTeam.players.some((player) => player.id === id);
  const defaultStrikerId = battingTeam.players[0]?.id ?? '';
  const opener1 = openingPlayers && isBatter(openingPlayers.strikerId)
    ? openingPlayers.strikerId
    : defaultStrikerId;
  const defaultNonStrikerId = battingTeam.players.find((player) => player.id !== opener1)?.id ?? '';
  const opener2 = openingPlayers && isBatter(openingPlayers.nonStrikerId) && openingPlayers.nonStrikerId !== opener1
    ? openingPlayers.nonStrikerId
    : defaultNonStrikerId;
  const defaultBowlerId = bowlingTeam.players[bowlingTeam.players.length - 1]?.id ?? bowlingTeam.players[0]?.id ?? '';
  const openerBowler = openingPlayers && isBowler(openingPlayers.bowlerId)
    ? openingPlayers.bowlerId
    : defaultBowlerId;

  const secondInnings: InningsState = {
    number: 2,
    battingTeamId: battingTeam.id,
    bowlingTeamId: bowlingTeam.id,
    openerStrikerId: opener1,
    openerNonStrikerId: opener2,
    openingBowlerId: openerBowler,
    activeStrikerId: opener1,
    activeNonStrikerId: opener2,
    activeBowlerId: openerBowler,
    status: 'LIVE',
    target: firstProj.runs + 1,
    partialData: match.mode === 'QUICK',
  };

  const nextVersion = match.version + 1;
  const now = new Date().toISOString();

  return {
    ...match,
    status: 'LIVE',
    version: nextVersion,
    innings: [{ ...firstInnings, status: 'COMPLETED' }, secondInnings],
    currentInningsIndex: 1,
    latestEvent: {
      id: `inn2_${nextVersion}`,
      version: nextVersion,
      kind: 'STATUS',
      celebration: 'NONE',
      chip: '2nd',
      headline: `2nd Innings · Target ${firstProj.runs + 1}`,
      subline: `${battingTeam.name} need ${firstProj.runs + 1} to win`,
      timestamp: now,
    },
  };
}

export function publishMatch(match: MatchRecord): MatchRecord {
  if (match.visibility !== 'PRIVATE') return match;
  return {
    ...match,
    visibility: 'PUBLIC',
    publishedAt: new Date().toISOString(),
  };
}

export function endMatch(match: MatchRecord): MatchRecord {
  if (match.status === 'COMPLETED' || match.status === 'ABANDONED') return match;
  const first = projectInnings(match, 1);
  const second = projectInnings(match, 2);
  const active = second ?? first;
  if (!active) return match;

  let winnerTeamId: string | null = null;
  let resultSummary = 'Match ended · No result';
  if (first && second) {
    if (second.runs > first.runs) {
      winnerTeamId = second.battingTeam.id;
      resultSummary = `${second.battingTeam.name} won by ${Math.max(1, second.battingTeam.players.length - 1 - second.wickets)} wickets`;
    } else if (first.runs > second.runs) {
      winnerTeamId = first.battingTeam.id;
      resultSummary = `${first.battingTeam.name} won by ${first.runs - second.runs} runs`;
    } else {
      resultSummary = 'Match tied';
    }
  }

  const now = new Date().toISOString();
  const version = match.version + 1;
  return {
    ...match,
    status: 'COMPLETED',
    winnerTeamId,
    resultSummary,
    innings: match.innings.map((innings) => ({ ...innings, status: 'COMPLETED' })),
    version,
    latestEvent: {
      id: `end_${match.id}_${version}`,
      version,
      kind: 'STATUS',
      celebration: 'MATCH_END',
      chip: 'Final',
      headline: resultSummary,
      subline: `${active.battingTeam.shortName} ${active.runs}/${active.wickets} (${active.oversDisplay})`,
      timestamp: now,
    },
  };
}

export function setPlayerOfMatch(match: MatchRecord, playerId: string | null): MatchRecord {
  if (match.status !== 'COMPLETED') return match;
  if (playerId && ![...match.teamA.players, ...match.teamB.players].some((player) => player.id === playerId)) {
    return match;
  }
  const normalizedPlayerId = playerId || null;
  if ((match.playerOfMatchId ?? null) === normalizedPlayerId) return match;
  return { ...match, playerOfMatchId: normalizedPlayerId, version: match.version + 1 };
}

export function createQuickMatch(params: {
  teamAName: string;
  teamBName: string;
  overs: number;
  venue: string;
  mode: ScoringMode;
  battingFirst: 'A' | 'B';
  playersPerTeam?: number;
  teamAPlayers?: string[];
  teamBPlayers?: string[];
  matchLabel?: string;
  tossSummary?: string;
  openingStrikerIndex?: number;
  openingNonStrikerIndex?: number;
  openingBowlerIndex?: number;
}): MatchRecord {
  const idSlug = Math.random().toString(36).slice(2, 10);
  const teamAId = `team_a_${idSlug}`;
  const teamBId = `team_b_${idSlug}`;

  const makeShort = (name: string) => {
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1].slice(0, 2)).toUpperCase();
    }
    return name.trim().slice(0, 3).toUpperCase();
  };

  const buildPlayers = (teamId: string, names: string[] | undefined, fallbackPrefix: string): Player[] => {
    const named = (names ?? []).map((n) => n.trim());
    const count = params.playersPerTeam ?? (named.filter(Boolean).length >= 2 ? named.length : 11);
    const list = Array.from({ length: count }, (_, i) => named[i] || `${fallbackPrefix} Player ${i + 1}`);
    return list.map((fullName, idx) => {
      const chunks = fullName.split(' ');
      const shortName =
        chunks.length > 1 ? `${chunks[0][0]}. ${chunks.slice(1).join(' ')}` : fullName;
      return {
        id: `${teamId}_p${idx + 1}`,
        name: fullName,
        shortName,
        role: idx < 5 ? 'Batter' : idx < 7 ? 'All-rounder' : 'Bowler',
        jerseyNumber: idx + 1,
      };
    });
  };

  const teamA: Team = {
    id: teamAId,
    name: params.teamAName.trim(),
    shortName: makeShort(params.teamAName),
    accentColor: '#096A49',
    players: buildPlayers(teamAId, params.teamAPlayers, makeShort(params.teamAName)),
  };

  const teamB: Team = {
    id: teamBId,
    name: params.teamBName.trim(),
    shortName: makeShort(params.teamBName),
    accentColor: '#175AB5',
    players: buildPlayers(teamBId, params.teamBPlayers, makeShort(params.teamBName)),
  };

  const battingTeam = params.battingFirst === 'A' ? teamA : teamB;
  const bowlingTeam = params.battingFirst === 'A' ? teamB : teamA;

  const validPlayerIndex = (index: number | undefined, team: Team, fallback: number) =>
    Number.isInteger(index) && index! >= 0 && index! < team.players.length ? index! : fallback;
  const strikerIndex = validPlayerIndex(params.openingStrikerIndex, battingTeam, 0);
  let nonStrikerIndex = validPlayerIndex(params.openingNonStrikerIndex, battingTeam, 1);
  if (strikerIndex === nonStrikerIndex) nonStrikerIndex = strikerIndex === 0 ? 1 : 0;
  const bowlerIndex = validPlayerIndex(params.openingBowlerIndex, bowlingTeam, bowlingTeam.players.length - 1);
  const opener1 = battingTeam.players[strikerIndex].id;
  const opener2 = battingTeam.players[nonStrikerIndex].id;
  const bowler1 = bowlingTeam.players[bowlerIndex].id;
  const now = new Date().toISOString();

  return {
    id: `match_${idSlug}`,
    publicId: `m_${idSlug}`,
    tournamentId: null,
    matchLabel: params.matchLabel ?? 'Quick Match',
    venue: params.venue.trim() || 'Local Turf Ground',
    scheduledAt: now,
    status: 'LIVE',
    mode: params.mode,
    visibility: 'UNLISTED',
    publishedAt: now,
    tossSummary: params.tossSummary ?? `${battingTeam.name} elected to bat first`,
    rules: {
      ...DEFAULT_RULESET,
      oversPerInnings: params.overs,
      label: `${params.overs} Overs · Local Rules`,
    },
    teamA,
    teamB,
    innings: [
      {
        number: 1,
        battingTeamId: battingTeam.id,
        bowlingTeamId: bowlingTeam.id,
        openerStrikerId: opener1,
        openerNonStrikerId: opener2,
        openingBowlerId: bowler1,
        activeStrikerId: opener1,
        activeNonStrikerId: opener2,
        activeBowlerId: bowler1,
        status: 'LIVE',
        partialData: params.mode === 'QUICK',
      },
    ],
    currentInningsIndex: 0,
    events: [],
    adjustments: [],
    auditLog: [],
    version: 1,
    latestEvent: {
      id: `start_${idSlug}`,
      version: 1,
      kind: 'STATUS',
      celebration: 'NONE',
      chip: 'Live',
      headline: 'Match started',
      subline: `${battingTeam.name} batting first`,
      timestamp: now,
    },
  };
}

/**
 * Circle method round-robin fixture generator (handles both even and odd team counts)
 */
export function generateRoundRobinFixtures(teams: Team[], defaultVenue = 'Turf Arena Ground A'): GeneratedFixture[] {
  if (teams.length < 2) return [];

  const list: (Team | null)[] = [...teams];
  if (list.length % 2 === 1) {
    list.push(null); // BYE slot
  }

  const n = list.length;
  const totalRounds = n - 1;
  const half = n / 2;
  const fixtures: GeneratedFixture[] = [];
  let matchNumber = 1;

  const venues = [defaultVenue];

  const rotating = [...list];
  for (let round = 0; round < totalRounds; round++) {
    for (let i = 0; i < half; i++) {
      const home = rotating[i];
      const away = rotating[n - 1 - i];
      if (home && away) {
        fixtures.push({
          id: `fix_r${round + 1}_m${matchNumber}`,
          round: round + 1,
          matchNumber,
          teamA: round % 2 === 0 ? home : away,
          teamB: round % 2 === 0 ? away : home,
          slotLabel: 'To be scheduled',
          venue: venues[(matchNumber - 1) % venues.length],
        });
        matchNumber += 1;
      }
    }
    // Rotate all except index 0
    const fixed = rotating[0];
    const rest = rotating.slice(1);
    const last = rest.pop()!;
    rotating.splice(0, rotating.length, fixed, last, ...rest);
  }

  return fixtures;
}

export interface CompletedResultSummary {
  teamAId: string;
  teamBId: string;
  teamARuns: number;
  teamABallsFaced: number;
  teamAAllOut: boolean;
  teamBRuns: number;
  teamBBallsFaced: number;
  teamBAllOut: boolean;
  maxBalls: number;
  ballsPerOver: number;
  winnerTeamId: string | null; // null = tie
}

/**
 * Computes aggregate Net Run Rate & points table strictly using aggregate runs / aggregate overs
 * (treating all-out innings as full quota overs per standard limited-overs cricket rules).
 */
export function calculateTournamentStandings(
  teams: Team[],
  results: CompletedResultSummary[]
): StandingRow[] {
  const map = new Map<
    string,
    {
      team: Team;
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
      form: ('W' | 'L' | 'T' | 'N')[];
    }
  >();

  for (const t of teams) {
    map.set(t.id, {
      team: t,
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
      form: [],
    });
  }

  for (const r of results) {
    const a = map.get(r.teamAId);
    const b = map.get(r.teamBId);
    if (!a || !b) continue;

    const aOvers = (r.teamAAllOut ? r.maxBalls : r.teamABallsFaced) / r.ballsPerOver;
    const bOvers = (r.teamBAllOut ? r.maxBalls : r.teamBBallsFaced) / r.ballsPerOver;

    a.played += 1;
    b.played += 1;
    a.runsFor += r.teamARuns;
    a.oversFor += aOvers;
    a.runsAgainst += r.teamBRuns;
    a.oversAgainst += bOvers;

    b.runsFor += r.teamBRuns;
    b.oversFor += bOvers;
    b.runsAgainst += r.teamARuns;
    b.oversAgainst += aOvers;

    if (r.winnerTeamId === r.teamAId) {
      a.won += 1;
      a.points += 2;
      a.form.push('W');
      b.lost += 1;
      b.form.push('L');
    } else if (r.winnerTeamId === r.teamBId) {
      b.won += 1;
      b.points += 2;
      b.form.push('W');
      a.lost += 1;
      a.form.push('L');
    } else {
      a.tied += 1;
      b.tied += 1;
      a.points += 1;
      b.points += 1;
      a.form.push('T');
      b.form.push('T');
    }
  }

  return Array.from(map.values())
    .map((entry) => {
      const rateFor = entry.oversFor > 0 ? entry.runsFor / entry.oversFor : 0;
      const rateAgainst = entry.oversAgainst > 0 ? entry.runsAgainst / entry.oversAgainst : 0;
      return {
        teamId: entry.team.id,
        teamName: entry.team.name,
        shortName: entry.team.shortName,
        accentColor: entry.team.accentColor,
        played: entry.played,
        won: entry.won,
        lost: entry.lost,
        tied: entry.tied,
        noResult: entry.noResult,
        points: entry.points,
        nrr: Number((rateFor - rateAgainst).toFixed(3)),
        form: entry.form.slice(-5),
      };
    })
    .sort((x, y) => y.points - x.points || y.nrr - x.nrr || y.won - x.won);
}

/** Points table from matches this tournament has actually completed. */
export function standingsFromTournamentMatches(
  teams: Team[],
  matches: MatchRecord[]
): StandingRow[] {
  const idByName = new Map(teams.map((team) => [team.name.trim().toLowerCase(), team.id]));
  const results: CompletedResultSummary[] = [];

  for (const match of matches) {
    if (match.status !== 'COMPLETED') continue;
    const first = projectInnings(match, 1);
    const second = projectInnings(match, 2);
    if (!first || !second) continue;

    const teamAId = idByName.get(match.teamA.name.trim().toLowerCase());
    const teamBId = idByName.get(match.teamB.name.trim().toLowerCase());
    if (!teamAId || !teamBId) continue;

    const inningsFor = (team: Team) =>
      first.battingTeam.id === team.id ? first : second.battingTeam.id === team.id ? second : null;
    const teamAInnings = inningsFor(match.teamA);
    const teamBInnings = inningsFor(match.teamB);
    if (!teamAInnings || !teamBInnings) continue;

    const maxBalls = match.rules.oversPerInnings * match.rules.ballsPerOver;
    const allOut = (innings: ProjectedInnings) => innings.wickets >= match.rules.maxWickets;
    let winnerTeamId: string | null = null;
    if (match.winnerTeamId === match.teamA.id) winnerTeamId = teamAId;
    else if (match.winnerTeamId === match.teamB.id) winnerTeamId = teamBId;

    results.push({
      teamAId,
      teamBId,
      teamARuns: teamAInnings.runs,
      teamABallsFaced: teamAInnings.legalBalls,
      teamAAllOut: allOut(teamAInnings),
      teamBRuns: teamBInnings.runs,
      teamBBallsFaced: teamBInnings.legalBalls,
      teamBAllOut: allOut(teamBInnings),
      maxBalls,
      ballsPerOver: match.rules.ballsPerOver,
      winnerTeamId,
    });
  }

  return calculateTournamentStandings(teams, results);
}
