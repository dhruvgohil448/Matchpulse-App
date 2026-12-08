import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyManualScoreAdjustment,
  calculateRunRate,
  calculateTournamentStandings,
  correctDelivery,
  createQuickMatch,
  formatOvers,
  generateRoundRobinFixtures,
  getActiveProjection,
  recordDelivery,
  startSecondInnings,
  undoLastDelivery,
} from './cricketEngine';
import { createInitialMatches, SEED_TEAMS, SEED_TOURNAMENT_RESULTS } from './seedData';
import type { DeliveryInput } from './types';

const NO_EXTRAS = { wide: 0, noBall: 0, bye: 0, legBye: 0, penalty: 0 };

function batRun(n: number): DeliveryInput {
  return {
    batRuns: n,
    extras: { ...NO_EXTRAS },
    completedRuns: n,
    boundary: n === 4 ? 'FOUR' : n === 6 ? 'SIX' : 'NONE',
    dismissal: null,
  };
}

test('formatOvers and calculateRunRate compute legal ball math accurately', () => {
  assert.equal(formatOvers(0, 6), '0.0');
  assert.equal(formatOvers(6, 6), '1.0');
  assert.equal(formatOvers(52, 6), '8.4');
  assert.equal(calculateRunRate(86, 52, 6), 9.92);
  assert.equal(calculateRunRate(10, 0, 6), 0);
});

test('Quick match records runs, boundaries, extras, free hits, and strike rotation', () => {
  let match = createQuickMatch({
    teamAName: 'Deccan XI',
    teamBName: 'Apex XI',
    overs: 5,
    venue: 'Turf 1',
    mode: 'DETAILED',
    battingFirst: 'A',
    teamAPlayers: ['A. Verma', 'B. Rao', 'C. Singh'],
    teamBPlayers: ['X. Patel', 'Y. Shah', 'Z. Khan'],
  });

  const opener1 = match.innings[0].activeStrikerId;
  const opener2 = match.innings[0].activeNonStrikerId;

  // Record 1 run -> strike swaps
  match = recordDelivery(match, batRun(1));
  let proj = getActiveProjection(match)!;
  assert.equal(proj.runs, 1);
  assert.equal(proj.legalBalls, 1);
  assert.equal(proj.striker?.playerId, opener2);

  // Record Wide -> +1 run, NOT a legal ball, strike does not swap
  match = recordDelivery(match, {
    batRuns: 0,
    extras: { ...NO_EXTRAS, wide: 1 },
    completedRuns: 0,
    boundary: 'NONE',
    dismissal: null,
  });
  proj = getActiveProjection(match)!;
  assert.equal(proj.runs, 2);
  assert.equal(proj.legalBalls, 1);
  assert.equal(proj.extrasBreakdown.wide, 1);
  assert.equal(proj.striker?.playerId, opener2);

  // Record No-Ball + 4 off bat -> +5 runs, NOT legal ball, free hit activated, FOUR celebration
  match = recordDelivery(match, {
    batRuns: 4,
    extras: { ...NO_EXTRAS, noBall: 1 },
    completedRuns: 0,
    boundary: 'FOUR',
    dismissal: null,
  });
  proj = getActiveProjection(match)!;
  assert.equal(proj.runs, 7);
  assert.equal(proj.legalBalls, 1);
  assert.equal(proj.isFreeHit, true);
  assert.equal(match.latestEvent?.celebration, 'FOUR');
  assert.equal(proj.striker?.runs, 4);

  // Next legal dot clears free hit
  match = recordDelivery(match, batRun(0));
  proj = getActiveProjection(match)!;
  assert.equal(proj.legalBalls, 2);
  assert.equal(proj.isFreeHit, false);

  // Undo reverts dot ball cleanly and sets CORRECTION celebration
  match = undoLastDelivery(match);
  proj = getActiveProjection(match)!;
  assert.equal(proj.legalBalls, 1);
  assert.equal(match.latestEvent?.celebration, 'CORRECTION');
  assert.equal(match.auditLog[0].action, 'UNDO_DELIVERY');
});

test('Wicket dismissal credits bowler for caught but not for run-out', () => {
  let match = createQuickMatch({
    teamAName: 'Alpha',
    teamBName: 'Beta',
    overs: 5,
    venue: 'Ground A',
    mode: 'DETAILED',
    battingFirst: 'A',
    teamAPlayers: ['P1', 'P2', 'P3', 'P4'],
    teamBPlayers: ['B1', 'B2', 'B3'],
  });

  const p1 = match.teamA.players[0].id;
  const p2 = match.teamA.players[1].id;
  const p3 = match.teamA.players[2].id;
  const p4 = match.teamA.players[3].id;

  // Caught dismissal credits bowler
  match = recordDelivery(match, {
    batRuns: 0,
    extras: { ...NO_EXTRAS },
    completedRuns: 0,
    boundary: 'NONE',
    dismissal: { type: 'CAUGHT', dismissedBatterId: p1, fielderName: 'B2', nextBatterId: p3 },
  });
  let proj = getActiveProjection(match)!;
  assert.equal(proj.wickets, 1);
  assert.equal(proj.currentBowler?.wickets, 1);
  assert.equal(proj.striker?.playerId, p3);
  assert.equal(match.latestEvent?.celebration, 'WICKET');

  // Run-out dismissal of non-striker does NOT credit bowler
  match = recordDelivery(match, {
    batRuns: 1,
    extras: { ...NO_EXTRAS },
    completedRuns: 1,
    boundary: 'NONE',
    dismissal: { type: 'RUN_OUT', dismissedBatterId: p2, fielderName: 'B3', nextBatterId: p4 },
  });
  proj = getActiveProjection(match)!;
  assert.equal(proj.wickets, 2);
  assert.equal(proj.currentBowler?.wickets, 1);
  assert.equal(proj.nonStriker?.playerId, p4);
});

test('Historical delivery correction deterministically replays score and logs audit without replaying celebration', () => {
  const matches = createInitialMatches();
  const live = matches[0]; // Titans XI 86/2 (8.4)
  const beforeProj = getActiveProjection(live)!;
  assert.equal(beforeProj.runs, 86);
  assert.equal(beforeProj.wickets, 2);
  assert.equal(beforeProj.oversDisplay, '8.4');

  const lastEvent = live.events[live.events.length - 1]; // was 1 run
  const corrected = correctDelivery(live, lastEvent.id, batRun(4), 'Boundary touched rope');
  const afterProj = getActiveProjection(corrected)!;

  assert.equal(afterProj.runs, 89);
  assert.equal(corrected.latestEvent?.celebration, 'CORRECTION');
  assert.equal(corrected.auditLog[0].action, 'CORRECT_DELIVERY');
  assert.equal(corrected.auditLog[0].reason, 'Boundary touched rope');
});

test('Chase victory auto-completes match with winning margin', () => {
  let match = createQuickMatch({
    teamAName: 'Team One',
    teamBName: 'Team Two',
    overs: 1,
    venue: 'Box Turf',
    mode: 'DETAILED',
    battingFirst: 'A',
    teamAPlayers: ['A1', 'A2', 'A3'],
    teamBPlayers: ['B1', 'B2', 'B3'],
  });

  // 1st innings: 6 runs in 1 over
  for (let i = 0; i < 6; i++) {
    match = recordDelivery(match, batRun(1));
  }
  assert.equal(match.status, 'INNINGS_BREAK');

  // Start 2nd innings (Target 7)
  match = startSecondInnings(match);
  assert.equal(match.status, 'LIVE');
  assert.equal(getActiveProjection(match)?.target, 7);

  // Score 6 then 1 -> chased!
  match = recordDelivery(match, batRun(6));
  assert.equal(match.status, 'LIVE');
  match = recordDelivery(match, batRun(1));
  assert.equal(match.status, 'COMPLETED');
  assert.equal(match.winnerTeamId, match.teamB.id);
  assert.match(match.resultSummary ?? '', /Team Two won by/);
});

test('Manual score adjustment marks partialData and logs audit entry', () => {
  const match = createQuickMatch({
    teamAName: 'Red',
    teamBName: 'Blue',
    overs: 6,
    venue: 'Park',
    mode: 'DETAILED',
    battingFirst: 'A',
  });
  const adjusted = applyManualScoreAdjustment(match, 24, 1, 'Joined match at over 3');
  const proj = getActiveProjection(adjusted)!;
  assert.equal(proj.runs, 24);
  assert.equal(proj.wickets, 1);
  assert.equal(proj.partialData, true);
  assert.equal(adjusted.auditLog[0].action, 'MANUAL_SCORE_ADJUSTMENT');
});

test('Round-robin fixtures handle even & odd teams and NRR standings sort accurately', () => {
  const evenFixtures = generateRoundRobinFixtures(SEED_TEAMS); // 6 teams -> 15 matches
  assert.equal(evenFixtures.length, 15);

  const oddFixtures = generateRoundRobinFixtures(SEED_TEAMS.slice(0, 5)); // 5 teams -> 10 matches
  assert.equal(oddFixtures.length, 10);

  const standings = calculateTournamentStandings(SEED_TEAMS, SEED_TOURNAMENT_RESULTS);
  assert.equal(standings.length, 6);
  // Top two should be Titans XI (4 pts) and Falcons United (4 pts)
  assert.equal(standings[0].points, 4);
  assert.equal(standings[1].points, 4);
  assert.ok(standings[0].nrr >= standings[1].nrr);
});
