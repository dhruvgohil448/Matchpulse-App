import {
  DEFAULT_RULESET,
  recordDelivery,
  startSecondInnings,
  type CompletedResultSummary,
} from './cricketEngine';
import type { DeliveryInput, MatchRecord, Player, Team, Tournament } from './types';

function makeTeam(
  id: string,
  name: string,
  shortName: string,
  accentColor: string,
  roster: [string, string, Player['role']][]
): Team {
  return {
    id,
    name,
    shortName,
    accentColor,
    players: roster.map(([full, short, role], idx) => ({
      id: `${id}_p${idx + 1}`,
      name: full,
      shortName: short,
      role,
      jerseyNumber: [7, 18, 45, 33, 12, 99, 24, 10, 14, 8, 55][idx] ?? idx + 1,
    })),
  };
}

export const SEED_TEAMS: Team[] = [
  makeTeam('t_titans', 'Titans XI', 'TIT', '#096A49', [
    ['Aarav Sharma', 'A. Sharma', 'Batter'],
    ['Rohan Patel', 'R. Patel', 'Batter'],
    ['Karan Mehta', 'K. Mehta', 'Wicketkeeper'],
    ['Vikram Nair', 'V. Nair', 'All-rounder'],
    ['Siddharth Joshi', 'S. Joshi', 'Batter'],
    ['Harshvardhan Rao', 'H. Rao', 'All-rounder'],
    ['Pranav Kulkarni', 'P. Kulkarni', 'All-rounder'],
    ['Nikhil Verma', 'N. Verma', 'Bowler'],
    ['Varun Desai', 'V. Desai', 'Bowler'],
    ['Mohit Bansal', 'M. Bansal', 'Bowler'],
    ['Arjun Iyer', 'A. Iyer', 'Bowler'],
  ]),
  makeTeam('t_warriors', 'Warriors XI', 'WAR', '#175AB5', [
    ['Kabir Malhotra', 'K. Malhotra', 'Batter'],
    ['Ishaan Khanna', 'I. Khanna', 'Batter'],
    ['Tanmay Gupta', 'T. Gupta', 'Wicketkeeper'],
    ['Rishabh Tiwari', 'R. Tiwari', 'All-rounder'],
    ['Aniket Choudhary', 'A. Choudhary', 'Batter'],
    ['Saurabh Yadav', 'S. Yadav', 'All-rounder'],
    ['Deepak Chahar', 'D. Chahar', 'All-rounder'],
    ['Devansh Shah', 'D. Shah', 'Bowler'],
    ['Yashwant Singh', 'Y. Singh', 'Bowler'],
    ['Raghavendra Gowda', 'R. Gowda', 'Bowler'],
    ['Akash Mishra', 'A. Mishra', 'Bowler'],
  ]),
  makeTeam('t_strikers', 'Royal Strikers', 'ROY', '#5745A6', [
    ['Manish Rawat', 'M. Rawat', 'Batter'],
    ['Aditya Bhatia', 'A. Bhatia', 'Batter'],
    ['Kunal Saxena', 'K. Saxena', 'Wicketkeeper'],
    ['Shubham Jain', 'S. Jain', 'All-rounder'],
    ['Parthiv Chauhan', 'P. Chauhan', 'Batter'],
    ['Tushar Kapoor', 'T. Kapoor', 'All-rounder'],
    ['Neeraj Dubey', 'N. Dubey', 'Bowler'],
    ['Chirag Solanki', 'C. Solanki', 'Bowler'],
    ['Omkar Pawar', 'O. Pawar', 'Bowler'],
    ['Gaurav Saini', 'G. Saini', 'Bowler'],
    ['Mayank Joshi', 'M. Joshi', 'Bowler'],
  ]),
  makeTeam('t_blasters', 'Metro Blasters', 'MET', '#B42332', [
    ['Samarth Shetty', 'S. Shetty', 'Batter'],
    ['Vivek Pillai', 'V. Pillai', 'Batter'],
    ['Abhishek Menon', 'A. Menon', 'Wicketkeeper'],
    ['Nitin Kulkarni', 'N. Kulkarni', 'All-rounder'],
    ['Rahul Deshmukh', 'R. Deshmukh', 'Batter'],
    ['Ajinkya Patil', 'A. Patil', 'All-rounder'],
    ['Sanket More', 'S. More', 'Bowler'],
    ['Prashant Kale', 'P. Kale', 'Bowler'],
    ['Tejas Sawant', 'T. Sawant', 'Bowler'],
    ['Darshan Naik', 'D. Naik', 'Bowler'],
    ['Hemant Joshi', 'H. Joshi', 'Bowler'],
  ]),
  makeTeam('t_spartans', 'Spartan Box XI', 'SPA', '#91520D', [
    ['Ritesh Agarwal', 'R. Agarwal', 'Batter'],
    ['Dhruv Gohil', 'D. Gohil', 'Batter'],
    ['Uday Parmar', 'U. Parmar', 'Wicketkeeper'],
    ['Jayesh Dave', 'J. Dave', 'All-rounder'],
    ['Kishan Trivedi', 'K. Trivedi', 'Batter'],
    ['Bhavesh Modi', 'B. Modi', 'All-rounder'],
    ['Sagar Panchal', 'S. Panchal', 'Bowler'],
    ['Hardik Thakkar', 'H. Thakkar', 'Bowler'],
    ['Meet Solanki', 'M. Solanki', 'Bowler'],
    ['Vimal Bhatt', 'V. Bhatt', 'Bowler'],
    ['Nilesh Rathod', 'N. Rathod', 'Bowler'],
  ]),
  makeTeam('t_falcons', 'Falcons United', 'FAL', '#1D5C63', [
    ['Zaid Siddiqui', 'Z. Siddiqui', 'Batter'],
    ['Farhan Shaikh', 'F. Shaikh', 'Batter'],
    ['Armaan Qureshi', 'A. Qureshi', 'Wicketkeeper'],
    ['Sameer Khan', 'S. Khan', 'All-rounder'],
    ['Rehan Mirza', 'R. Mirza', 'Batter'],
    ['Bilal Ansari', 'B. Ansari', 'All-rounder'],
    ['Imran Patel', 'I. Patel', 'Bowler'],
    ['Tariq Ali', 'T. Ali', 'Bowler'],
    ['Danish Sayyed', 'D. Sayyed', 'Bowler'],
    ['Salman Sheikh', 'S. Sheikh', 'Bowler'],
    ['Wasim Pathan', 'W. Pathan', 'Bowler'],
  ]),
];

const NO_EXTRAS = { wide: 0, noBall: 0, bye: 0, legBye: 0, penalty: 0 };

function run(n: number): DeliveryInput {
  return {
    batRuns: n,
    extras: { ...NO_EXTRAS },
    completedRuns: n,
    boundary: n === 4 ? 'FOUR' : n === 6 ? 'SIX' : 'NONE',
    dismissal: null,
  };
}

function wide(extra = 0): DeliveryInput {
  return {
    batRuns: 0,
    extras: { ...NO_EXTRAS, wide: 1 + extra },
    completedRuns: extra,
    boundary: 'NONE',
    dismissal: null,
  };
}

function wicketCaught(dismissedBatterId: string, nextBatterId: string, fielderName: string): DeliveryInput {
  return {
    batRuns: 0,
    extras: { ...NO_EXTRAS },
    completedRuns: 0,
    boundary: 'NONE',
    dismissal: {
      type: 'CAUGHT',
      dismissedBatterId,
      fielderName,
      nextBatterId,
    },
  };
}

function createTitansVsWarriorsLive(): MatchRecord {
  const titans = SEED_TEAMS[0];
  const warriors = SEED_TEAMS[1];

  // Start with a clean base match and replay realistic deliveries up to 86/2 in 8.4 overs
  // Match PRD wireframe: Titans XI 86/2 (8.4), A. Sharma 42*(25), R. Patel 28*(19), D. Shah bowling, This Over [1][Wd][0][4][1]
  let match: MatchRecord = {
    id: 'match_04',
    publicId: 'm_8qx3r2k9vn',
    tournamentId: 'tour_pcl_2026',
    tournamentName: 'Premier Cricket League 2026',
    matchLabel: 'Match 04',
    venue: 'Turf Arena Ground B',
    scheduledAt: '2026-12-08T14:00:00Z',
    status: 'LIVE',
    mode: 'DETAILED',
    visibility: 'PUBLIC',
    publishedAt: '2026-12-08T13:55:00Z',
    tossSummary: 'Titans XI won the toss and elected to bat',
    rules: { ...DEFAULT_RULESET, oversPerInnings: 10 },
    teamA: titans,
    teamB: warriors,
    innings: [
      {
        number: 1,
        battingTeamId: titans.id,
        bowlingTeamId: warriors.id,
        openerStrikerId: titans.players[0].id, // A. Sharma
        openerNonStrikerId: titans.players[2].id, // K. Mehta (out early)
        openingBowlerId: warriors.players[8].id, // Y. Singh
        activeStrikerId: titans.players[0].id,
        activeNonStrikerId: titans.players[2].id,
        activeBowlerId: warriors.players[8].id,
        status: 'LIVE',
      },
    ],
    currentInningsIndex: 0,
    events: [],
    adjustments: [],
    auditLog: [],
    version: 31,
    latestEvent: null,
  };

  const setBowler = (m: MatchRecord, bowlerId: string): MatchRecord => ({
    ...m,
    innings: m.innings.map((inn, i) => (i === 0 ? { ...inn, activeBowlerId: bowlerId } : inn)),
  });

  const ySingh = warriors.players[8].id;
  const rGowda = warriors.players[9].id;
  const aMishra = warriors.players[10].id;
  const dShah = warriors.players[7].id;

  // Over 1 (Y. Singh) - 10 runs
  for (const d of [run(2), run(4), run(0), run(2), run(1), run(1)]) {
    match = recordDelivery(match, d);
  }
  // Over 2 (R. Gowda) - 7 runs + 1 wkt (K. Mehta out -> V. Nair in)
  match = setBowler(match, rGowda);
  match = recordDelivery(match, run(2));
  match = recordDelivery(match, run(4));
  match = recordDelivery(
    match,
    wicketCaught(titans.players[2].id, titans.players[3].id, 'T. Gupta')
  );
  match = recordDelivery(match, run(0));
  match = recordDelivery(match, run(0));
  match = recordDelivery(match, run(1));

  // Over 3 (Y. Singh) - 11 runs
  match = setBowler(match, ySingh);
  for (const d of [run(0), run(4), run(1), run(4), run(1), run(1)]) {
    match = recordDelivery(match, d);
  }

  // Over 4 (D. Shah) - 7 runs + 1 wkt (V. Nair out -> R. Patel in)
  match = setBowler(match, dShah);
  match = recordDelivery(match, run(1));
  match = recordDelivery(
    match,
    wicketCaught(titans.players[3].id, titans.players[1].id, 'K. Malhotra')
  );
  match = recordDelivery(match, run(2));
  match = recordDelivery(match, run(0));
  match = recordDelivery(match, run(4));
  match = recordDelivery(match, run(0));

  // Over 5 (A. Mishra) - 12 runs
  match = setBowler(match, aMishra);
  for (const d of [run(1), run(6), run(1), run(2), run(1), run(1)]) {
    match = recordDelivery(match, d);
  }

  // Over 6 (D. Shah) - 9 runs
  match = setBowler(match, dShah);
  for (const d of [run(2), run(1), run(0), run(4), run(1), run(1)]) {
    match = recordDelivery(match, d);
  }

  // Over 7 (R. Gowda) - 13 runs
  match = setBowler(match, rGowda);
  for (const d of [run(4), run(1), run(2), run(4), run(1), run(1)]) {
    match = recordDelivery(match, d);
  }

  // Over 8 (A. Mishra) - 10 runs
  match = setBowler(match, aMishra);
  for (const d of [run(1), run(2), run(4), run(0), run(2), run(1)]) {
    match = recordDelivery(match, d);
  }

  // Over 9 (D. Shah) - 4 legal balls + 1 wide: [1] [Wd] [0] [4] [1] = 7 runs -> total 86/2 (8.4)
  match = setBowler(match, dShah);
  for (const d of [run(1), wide(0), run(0), run(4), run(1)]) {
    match = recordDelivery(match, d);
  }

  // Keep A. Sharma on strike and R. Patel at non-striker (both genuinely not out!)
  match = {
    ...match,
    innings: match.innings.map((inn, i) =>
      i === 0
        ? {
            ...inn,
            activeStrikerId: titans.players[0].id,
            activeNonStrikerId: titans.players[1].id,
            activeBowlerId: dShah,
          }
        : inn
    ),
    latestEvent: {
      id: match.events[match.events.length - 1].id,
      version: match.version,
      kind: 'DELIVERY',
      celebration: 'NONE',
      chip: '1',
      headline: '1 run — A. Sharma',
      subline: 'TIT 86/2 (8.4)',
      timestamp: new Date().toISOString(),
    },
  };

  return match;
}

function createChaseThrillerLive(): MatchRecord {
  const royals = SEED_TEAMS[2];
  const blasters = SEED_TEAMS[3];

  let match: MatchRecord = {
    id: 'match_05',
    publicId: 'm_4kp9t7w2zx',
    tournamentId: 'tour_pcl_2026',
    tournamentName: 'Premier Cricket League 2026',
    matchLabel: 'Match 05',
    venue: 'Turf Arena Ground A',
    scheduledAt: '2026-12-08T16:30:00Z',
    status: 'LIVE',
    mode: 'DETAILED',
    visibility: 'PUBLIC',
    publishedAt: '2026-12-08T16:25:00Z',
    tossSummary: 'Metro Blasters won the toss and elected to bat',
    rules: { ...DEFAULT_RULESET, oversPerInnings: 6, label: '6 Overs · Box Cricket' },
    teamA: blasters,
    teamB: royals,
    innings: [
      {
        number: 1,
        battingTeamId: blasters.id,
        bowlingTeamId: royals.id,
        openerStrikerId: blasters.players[0].id,
        openerNonStrikerId: blasters.players[1].id,
        openingBowlerId: royals.players[7].id,
        activeStrikerId: blasters.players[0].id,
        activeNonStrikerId: blasters.players[1].id,
        activeBowlerId: royals.players[7].id,
        status: 'LIVE',
      },
    ],
    currentInningsIndex: 0,
    events: [],
    adjustments: [],
    auditLog: [],
    version: 1,
    latestEvent: null,
  };

  // 1st innings: 6 overs -> 68/2 (Target 69)
  const firstBalls: DeliveryInput[] = [
    run(4), run(1), run(2), run(0), run(6), run(1), // 14
    run(1), run(4), run(0), run(2), run(1), run(1), // 9 -> 23
    run(2), run(4), run(1), run(0), run(4), run(1), // 12 -> 35
    run(1), run(1), run(4), run(2), run(0), run(1), // 9 -> 44
    run(6), run(1), run(0), run(4), run(2), run(1), // 14 -> 58
    run(1), run(2), run(4), run(0), run(2), run(1), // 10 -> 68
  ];
  for (let i = 0; i < firstBalls.length; i++) {
    if (i > 0 && i % 6 === 0) {
      const bw = royals.players[7 + ((i / 6) % 3)].id;
      match = {
        ...match,
        innings: match.innings.map((inn, idx) => (idx === 0 ? { ...inn, activeBowlerId: bw } : inn)),
      };
    }
    match = recordDelivery(match, firstBalls[i]);
  }

  match = startSecondInnings(match);

  // 2nd innings chase: 4.3 overs -> 52/2 (Need 17 off 9 balls!)
  const secondBalls: DeliveryInput[] = [
    run(4), run(2), run(0), run(1), run(4), run(1), // 12
    run(1), run(6), run(0), run(1), run(2), run(0), // 10 -> 22
    run(2), run(1), run(4), run(1), run(2), run(1), // 11 -> 33
    run(0), run(4), run(2), run(6), run(1), run(0), // 13 -> 46
    run(2), run(4), run(0), // 6 -> 52 in 4.3 overs
  ];
  for (let i = 0; i < secondBalls.length; i++) {
    if (i > 0 && i % 6 === 0) {
      const bw = blasters.players[7 + ((i / 6) % 3)].id;
      match = {
        ...match,
        innings: match.innings.map((inn, idx) => (idx === 1 ? { ...inn, activeBowlerId: bw } : inn)),
      };
    }
    match = recordDelivery(match, secondBalls[i]);
  }

  return match;
}

function createCompletedMatch(): MatchRecord {
  const spartans = SEED_TEAMS[4];
  const falcons = SEED_TEAMS[5];

  let match: MatchRecord = {
    id: 'match_03',
    publicId: 'm_2vn6h8q1bc',
    tournamentId: 'tour_pcl_2026',
    tournamentName: 'Premier Cricket League 2026',
    matchLabel: 'Match 03',
    venue: 'Turf Arena Ground A',
    scheduledAt: '2026-12-07T10:00:00Z',
    status: 'LIVE',
    mode: 'DETAILED',
    visibility: 'PUBLIC',
    publishedAt: '2026-12-07T09:50:00Z',
    tossSummary: 'Spartan Box XI won the toss and elected to bat',
    rules: { ...DEFAULT_RULESET, oversPerInnings: 5, label: '5 Overs · League Match' },
    teamA: spartans,
    teamB: falcons,
    innings: [
      {
        number: 1,
        battingTeamId: spartans.id,
        bowlingTeamId: falcons.id,
        openerStrikerId: spartans.players[0].id,
        openerNonStrikerId: spartans.players[1].id,
        openingBowlerId: falcons.players[7].id,
        activeStrikerId: spartans.players[0].id,
        activeNonStrikerId: spartans.players[1].id,
        activeBowlerId: falcons.players[7].id,
        status: 'LIVE',
      },
    ],
    currentInningsIndex: 0,
    events: [],
    adjustments: [],
    auditLog: [],
    version: 1,
    latestEvent: null,
  };

  // 1st innings: 5 overs = 54 runs
  const i1 = [
    run(4), run(1), run(2), run(4), run(0), run(1),
    run(1), run(6), run(2), run(0), run(1), run(2),
    run(4), run(0), run(1), run(2), run(1), run(1),
    run(2), run(4), run(1), run(0), run(4), run(1),
    run(1), run(2), run(1), run(4), run(0), run(1),
  ];
  for (const d of i1) match = recordDelivery(match, d);

  match = startSecondInnings(match);

  // 2nd innings: Falcons chase 55 in 4.4 overs
  const i2 = [
    run(4), run(2), run(4), run(1), run(0), run(2),
    run(6), run(1), run(0), run(4), run(1), run(1),
    run(2), run(4), run(1), run(2), run(1), run(0),
    run(4), run(1), run(2), run(4), run(1), run(1),
    run(2), run(1), run(0), run(4),
  ];
  for (const d of i2) match = recordDelivery(match, d);

  return match;
}

function createUpcomingMatch(): MatchRecord {
  const titans = SEED_TEAMS[0];
  const royals = SEED_TEAMS[2];
  return {
    id: 'match_06',
    publicId: 'm_9df3y5r4lm',
    tournamentId: 'tour_pcl_2026',
    tournamentName: 'Premier Cricket League 2026',
    matchLabel: 'Match 06',
    venue: 'Turf Arena Ground B',
    scheduledAt: '2026-12-08T19:30:00Z',
    status: 'SCHEDULED',
    mode: 'DETAILED',
    visibility: 'PUBLIC',
    publishedAt: '2026-12-07T18:00:00Z',
    tossSummary: 'Toss at 7:15 PM',
    rules: { ...DEFAULT_RULESET, oversPerInnings: 10 },
    teamA: titans,
    teamB: royals,
    innings: [
      {
        number: 1,
        battingTeamId: titans.id,
        bowlingTeamId: royals.id,
        openerStrikerId: titans.players[0].id,
        openerNonStrikerId: titans.players[1].id,
        openingBowlerId: royals.players[7].id,
        activeStrikerId: titans.players[0].id,
        activeNonStrikerId: titans.players[1].id,
        activeBowlerId: royals.players[7].id,
        status: 'LIVE',
      },
    ],
    currentInningsIndex: 0,
    events: [],
    adjustments: [],
    auditLog: [],
    version: 1,
    latestEvent: null,
  };
}

export function createInitialMatches(): MatchRecord[] {
  return [
    createTitansVsWarriorsLive(),
    createChaseThrillerLive(),
    createCompletedMatch(),
    createUpcomingMatch(),
  ];
}

export const SEED_TOURNAMENT_RESULTS: CompletedResultSummary[] = [
  {
    teamAId: 't_titans',
    teamBId: 't_spartans',
    teamARuns: 108,
    teamABallsFaced: 60,
    teamAAllOut: false,
    teamBRuns: 92,
    teamBBallsFaced: 60,
    teamBAllOut: false,
    maxBalls: 60,
    ballsPerOver: 6,
    winnerTeamId: 't_titans',
  },
  {
    teamAId: 't_warriors',
    teamBId: 't_blasters',
    teamARuns: 96,
    teamABallsFaced: 60,
    teamAAllOut: false,
    teamBRuns: 84,
    teamBBallsFaced: 57,
    teamBAllOut: true,
    maxBalls: 60,
    ballsPerOver: 6,
    winnerTeamId: 't_warriors',
  },
  {
    teamAId: 't_strikers',
    teamBId: 't_falcons',
    teamARuns: 101,
    teamABallsFaced: 60,
    teamAAllOut: false,
    teamBRuns: 102,
    teamBBallsFaced: 55,
    teamBAllOut: false,
    maxBalls: 60,
    ballsPerOver: 6,
    winnerTeamId: 't_falcons',
  },
  {
    teamAId: 't_spartans',
    teamBId: 't_falcons',
    teamARuns: 54,
    teamABallsFaced: 30,
    teamAAllOut: false,
    teamBRuns: 57,
    teamBBallsFaced: 28,
    teamBAllOut: false,
    maxBalls: 30,
    ballsPerOver: 6,
    winnerTeamId: 't_falcons',
  },
  {
    teamAId: 't_titans',
    teamBId: 't_blasters',
    teamARuns: 112,
    teamABallsFaced: 60,
    teamAAllOut: false,
    teamBRuns: 95,
    teamBBallsFaced: 60,
    teamBAllOut: false,
    maxBalls: 60,
    ballsPerOver: 6,
    winnerTeamId: 't_titans',
  },
];

export function createInitialTournament(): Tournament {
  return {
    id: 'tour_pcl_2026',
    slug: 'premier-cricket-league-2026',
    name: 'Premier Cricket League 2026',
    season: 'Winter Edition',
    location: 'Turf Arena Complex · Grounds A & B',
    formatLabel: '6 Teams · Round Robin + Playoffs',
    status: 'LIVE',
    oversPerInnings: 10,
    teams: SEED_TEAMS,
    googleFormConnected: true,
    lastFormSyncAt: '2026-12-08T13:40:00Z',
    registrations: [
      {
        id: 'reg_101',
        externalResponseId: 'gf_resp_9921',
        source: 'GOOGLE_FORM',
        playerName: 'Naman Trivedi',
        role: 'All-rounder',
        preferredTeam: 'Titans XI',
        submittedAt: '2026-12-08T12:15:00Z',
        status: 'PENDING',
      },
      {
        id: 'reg_102',
        externalResponseId: 'gf_resp_9922',
        source: 'GOOGLE_FORM',
        playerName: 'Kshitij Deshpande',
        role: 'Bowler',
        preferredTeam: 'Warriors XI',
        submittedAt: '2026-12-08T12:42:00Z',
        status: 'PENDING',
      },
      {
        id: 'reg_103',
        externalResponseId: 'gf_resp_9922_dup',
        source: 'GOOGLE_FORM',
        playerName: 'Kshitij Deshpande',
        role: 'Bowler',
        preferredTeam: 'Warriors XI',
        submittedAt: '2026-12-08T12:44:00Z',
        status: 'DUPLICATE',
      },
      {
        id: 'reg_104',
        externalResponseId: 'gf_resp_9918',
        source: 'GOOGLE_FORM',
        playerName: 'Aarav Sharma',
        role: 'Batter',
        preferredTeam: 'Titans XI',
        submittedAt: '2026-12-07T09:10:00Z',
        status: 'APPROVED',
        assignedTeamId: 't_titans',
      },
      {
        id: 'reg_105',
        source: 'MANUAL',
        playerName: 'Devansh Shah',
        role: 'Bowler',
        preferredTeam: 'Warriors XI',
        submittedAt: '2026-12-07T10:30:00Z',
        status: 'APPROVED',
        assignedTeamId: 't_warriors',
      },
    ],
  };
}
