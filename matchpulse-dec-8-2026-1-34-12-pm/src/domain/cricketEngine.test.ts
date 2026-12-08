import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyManualScoreAdjustment,
  calculateRunRate,
  calculateTournamentStandings,
  correctDelivery,
  createQuickMatch,
  endMatch,
  formatOvers,
  generateRoundRobinFixtures,
  getActiveProjection,
  recordDelivery,
  setPlayerOfMatch,
  standingsFromTournamentMatches,
  startSecondInnings,
  undoLastDelivery,
} from './cricketEngine';
import { createInitialMatches, SEED_TEAMS, SEED_TOURNAMENT_RESULTS } from './seedData';
import { validateQuickMatchSetup, validateTournamentSetup } from './setupValidation';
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

test('TO-02/MA-02: setup validation rejects missing, duplicate, and out-of-range values', () => {
  assert.equal(validateTournamentSetup({ name: ' ', teamNames: ['One', 'Two'], overs: 10 }), 'Give the tournament a name.');
  assert.equal(validateTournamentSetup({ name: 'Cup', teamNames: ['One'], overs: 10 }), 'Add at least two teams.');
  assert.equal(validateTournamentSetup({ name: 'Cup', teamNames: ['One', ' one '], overs: 10 }), 'Each team name needs to be different.');
  assert.equal(validateTournamentSetup({ name: 'Cup', teamNames: ['One', 'Two'], overs: 51 }), 'Overs per innings must be between 1 and 50.');
  assert.equal(validateTournamentSetup({ name: ' Cup ', teamNames: [' One ', 'Two'], overs: 10 }), null);

  assert.equal(validateQuickMatchSetup({ teamAName: '', teamBName: 'B', overs: 10, playersPerTeam: 11 }), 'Enter both team names to start scoring.');
  assert.equal(validateQuickMatchSetup({ teamAName: 'A', teamBName: ' a ', overs: 10, playersPerTeam: 11 }), 'Team A and Team B must have different names.');
  assert.equal(validateQuickMatchSetup({ teamAName: 'A', teamBName: 'B', overs: 0, playersPerTeam: 11 }), 'Overs per innings must be between 1 and 50.');
  assert.equal(validateQuickMatchSetup({ teamAName: 'A', teamBName: 'B', overs: 5.5, playersPerTeam: 11 }), 'Overs per innings must be between 1 and 50.');
  assert.equal(validateQuickMatchSetup({ teamAName: 'A', teamBName: 'B', overs: 10, playersPerTeam: 1 }), 'Players per team must be between 2 and 15.');
  assert.equal(validateQuickMatchSetup({ teamAName: 'A', teamBName: 'B', overs: 10, playersPerTeam: 16 }), 'Players per team must be between 2 and 15.');
  assert.equal(validateQuickMatchSetup({ teamAName: ' A ', teamBName: 'B', overs: 50, playersPerTeam: 15 }), null);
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

test('QM-01/QM-03/QM-05/QM-06/QM-07: selected teams, lineups, player count, overs, and batting first initialize correctly', () => {
  const match = createQuickMatch({
    teamAName: 'Recent Falcons',
    teamBName: 'Recent Tigers',
    overs: 8,
    venue: 'Oval',
    mode: 'QUICK',
    battingFirst: 'B',
    playersPerTeam: 4,
    teamAPlayers: ['A One', 'A Two'],
    teamBPlayers: ['B One', 'B Two', 'B Three', 'B Four', 'B Five'],
  });

  assert.equal(match.teamA.name, 'Recent Falcons');
  assert.equal(match.teamB.name, 'Recent Tigers');
  assert.deepEqual(match.teamA.players.map((player) => player.name), [
    'A One', 'A Two', 'RFA Player 3', 'RFA Player 4',
  ]);
  assert.deepEqual(match.teamB.players.map((player) => player.name), ['B One', 'B Two', 'B Three', 'B Four']);
  assert.equal(match.rules.oversPerInnings, 8);
  assert.equal(match.mode, 'QUICK');
  assert.equal(match.innings[0].battingTeamId, match.teamB.id);
  assert.equal(match.innings[0].bowlingTeamId, match.teamA.id);
  assert.equal(match.innings[0].openerStrikerId, match.teamB.players[0].id);
});

test('MA-04/MA-05/MA-06: run values and extras update totals and legal balls correctly', () => {
  let match = createQuickMatch({
    teamAName: 'Batters', teamBName: 'Bowlers', overs: 5, venue: '', mode: 'DETAILED', battingFirst: 'A',
  });
  for (const runs of [0, 1, 2, 3, 4, 5, 6]) match = recordDelivery(match, batRun(runs));
  let projection = getActiveProjection(match)!;
  assert.equal(projection.runs, 21);
  assert.equal(projection.legalBalls, 7);
  assert.equal(projection.batters.reduce((total, batter) => total + batter.runs, 0), 21);

  const extras: DeliveryInput[] = [
    { batRuns: 0, extras: { ...NO_EXTRAS, wide: 2 }, completedRuns: 1, boundary: 'NONE', dismissal: null },
    { batRuns: 2, extras: { ...NO_EXTRAS, noBall: 1 }, completedRuns: 0, boundary: 'NONE', dismissal: null },
    { batRuns: 0, extras: { ...NO_EXTRAS, bye: 1 }, completedRuns: 1, boundary: 'NONE', dismissal: null },
    { batRuns: 0, extras: { ...NO_EXTRAS, legBye: 2 }, completedRuns: 2, boundary: 'NONE', dismissal: null },
    { batRuns: 0, extras: { ...NO_EXTRAS, penalty: 5 }, completedRuns: 0, boundary: 'NONE', dismissal: null },
  ];
  for (const input of extras) match = recordDelivery(match, input);
  projection = getActiveProjection(match)!;
  assert.equal(projection.runs, 34);
  assert.equal(projection.legalBalls, 10); // wide and no-ball are not legal balls
  assert.deepEqual(projection.extrasBreakdown, { wide: 2, noBall: 1, bye: 1, legBye: 2, penalty: 5 });
});

test('MA-07: dismissal types credit wickets according to cricket rules', () => {
  const credited = ['BOWLED', 'CAUGHT', 'LBW', 'STUMPED', 'HIT_WICKET'] as const;
  const uncredited = ['RUN_OUT', 'RETIRED_OUT'] as const;
  for (const type of [...credited, ...uncredited]) {
    const match = createQuickMatch({
      teamAName: 'Batters', teamBName: 'Bowlers', overs: 5, venue: '', mode: 'DETAILED', battingFirst: 'A',
      teamAPlayers: ['P1', 'P2', 'P3'], teamBPlayers: ['B1', 'B2', 'B3'],
    });
    const dismissedBatterId = match.teamA.players[0].id;
    const scored = recordDelivery(match, {
      batRuns: 0,
      extras: { ...NO_EXTRAS },
      completedRuns: 0,
      boundary: 'NONE',
      dismissal: { type, dismissedBatterId, nextBatterId: match.teamA.players[2].id },
    });
    const projection = getActiveProjection(scored)!;
    assert.equal(projection.wickets, 1, `${type} should count as a team wicket`);
    assert.equal(projection.currentBowler?.wickets, credited.includes(type as (typeof credited)[number]) ? 1 : 0, `${type} bowler credit`);
  }
});

test('MA-09/MA-13: innings close at the player-count wicket limit and completed matches reject scoring', () => {
  let match = createQuickMatch({
    teamAName: 'Short Side', teamBName: 'Other Side', overs: 4, venue: '', mode: 'DETAILED', battingFirst: 'A',
    playersPerTeam: 2,
  });
  const finalWicket = recordDelivery(match, {
    batRuns: 0,
    extras: { ...NO_EXTRAS },
    completedRuns: 0,
    boundary: 'NONE',
    dismissal: { type: 'BOWLED', dismissedBatterId: match.teamA.players[0].id },
  });
  assert.equal(finalWicket.status, 'INNINGS_BREAK');
  assert.equal(getActiveProjection(finalWicket)?.wickets, 1);
  const matchEnded = endMatch(finalWicket);
  const ignoredDelivery = recordDelivery(matchEnded, batRun(4));
  assert.equal(ignoredDelivery.events.length, matchEnded.events.length);
  assert.equal(ignoredDelivery.status, 'COMPLETED');
});

test('MA-09/MA-10: six legal balls finish an innings and the chase gets the correct target', () => {
  let match = createQuickMatch({
    teamAName: 'First', teamBName: 'Second', overs: 1, venue: '', mode: 'DETAILED', battingFirst: 'A',
  });
  for (let i = 0; i < 6; i++) match = recordDelivery(match, batRun(1));
  assert.equal(match.status, 'INNINGS_BREAK');
  assert.equal(getActiveProjection(match)?.runs, 6);
  match = startSecondInnings(match);
  assert.equal(getActiveProjection(match)?.target, 7);
  assert.equal(getActiveProjection(match)?.battingTeam.id, match.teamB.id);
});

test('QM-09/QM-10: manual end records no-result, win, loss, and tied outcomes', () => {
  const noBalls = createQuickMatch({
    teamAName: 'A', teamBName: 'B', overs: 2, venue: '', mode: 'DETAILED', battingFirst: 'A',
  });
  const earlyEnd = endMatch(noBalls);
  assert.equal(earlyEnd.status, 'COMPLETED');
  assert.equal(earlyEnd.winnerTeamId, null);
  assert.match(earlyEnd.resultSummary ?? '', /No result/);
  assert.equal(earlyEnd.latestEvent?.celebration, 'MATCH_END');
  assert.equal(endMatch(earlyEnd).version, earlyEnd.version);

  for (const [chaseRuns, expectedWinner, expectedText] of [
    [7, 'teamB', 'won by 2 wickets'],
    [4, 'teamA', 'won by 2 runs'],
    [6, null, 'Match tied'],
  ] as const) {
    let match = createQuickMatch({
      teamAName: 'A', teamBName: 'B', overs: 2, venue: '', mode: 'DETAILED', battingFirst: 'A',
      teamAPlayers: ['A1', 'A2', 'A3'], teamBPlayers: ['B1', 'B2', 'B3'],
    });
    for (let i = 0; i < 6; i++) match = recordDelivery(match, batRun(1));
    match = startSecondInnings(match);
    match = recordDelivery(match, batRun(chaseRuns));
    const ended = endMatch(match);
    assert.equal(ended.winnerTeamId, expectedWinner === 'teamB' ? ended.teamB.id : expectedWinner === 'teamA' ? ended.teamA.id : null);
    assert.match(ended.resultSummary ?? '', new RegExp(expectedText));
    assert.ok(ended.innings.every((innings) => innings.status === 'COMPLETED'));
  }
});

test('QM-11/QM-12: Player of the Match can be selected, changed, cleared, and must belong to the match', () => {
  const live = createQuickMatch({
    teamAName: 'A', teamBName: 'B', overs: 1, venue: '', mode: 'DETAILED', battingFirst: 'A',
  });
  const playerId = live.teamA.players[0].id;
  assert.equal(setPlayerOfMatch(live, playerId), live, 'cannot award before completion');

  const completed = endMatch(live);
  const awarded = setPlayerOfMatch(completed, playerId);
  assert.equal(awarded.playerOfMatchId, playerId);
  assert.equal(awarded.version, completed.version + 1);
  assert.equal(setPlayerOfMatch(awarded, 'unknown-player'), awarded);
  const changed = setPlayerOfMatch(awarded, awarded.teamB.players[0].id);
  assert.equal(changed.playerOfMatchId, changed.teamB.players[0].id);
  const cleared = setPlayerOfMatch(changed, null);
  assert.equal(cleared.playerOfMatchId, null);
});

test('TM-01/TM-02: round-robin fixtures include each pair exactly once', () => {
  for (const teams of [SEED_TEAMS.slice(0, 4), SEED_TEAMS.slice(0, 5)]) {
    const fixtures = generateRoundRobinFixtures(teams);
    const pairs = fixtures.map((fixture) => [fixture.teamA.id, fixture.teamB.id].sort().join(':'));
    assert.equal(new Set(pairs).size, pairs.length);
    assert.equal(pairs.length, teams.length * (teams.length - 1) / 2);
  }
});

test('TM-04/TM-05: completed tournament match scores feed correct standings', () => {
  let match = createQuickMatch({
    teamAName: 'Tournament A', teamBName: 'Tournament B', overs: 1, venue: '', mode: 'DETAILED', battingFirst: 'A',
  });
  match = { ...match, tournamentId: 'cup' };
  for (let i = 0; i < 6; i++) match = recordDelivery(match, batRun(1));
  match = startSecondInnings(match);
  for (let i = 0; i < 6; i++) match = recordDelivery(match, batRun(1));

  const teams = [
    { ...match.teamA, id: 'cup-a' },
    { ...match.teamB, id: 'cup-b' },
  ];
  const standings = standingsFromTournamentMatches(teams, [match]);
  assert.equal(standings[0].played, 1);
  assert.equal(standings[0].tied, 1);
  assert.equal(standings[0].points, 1);
  assert.equal(standings[1].played, 1);
  assert.equal(standings[1].tied, 1);
  assert.equal(standings[1].points, 1);
});
