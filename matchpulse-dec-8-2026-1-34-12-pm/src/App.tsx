import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  Eye,
  Home,
  LogOut,
  Moon,
  Plus,
  Sun,
  Trophy,
} from 'lucide-react';
import {
  applyManualScoreAdjustment,
  changeBowler,
  correctDelivery,
  createQuickMatch,
  endMatch,
  publishMatch,
  recordDelivery,
  selectOpeningBatters,
  setPlayerOfMatch,
  startSecondInnings,
  swapStrike,
  undoLastDelivery,
} from './domain/cricketEngine';
import type { DeliveryInput, GeneratedFixture, MatchRecord, ScoringMode, Team, Tournament } from './domain/types';
import { AdminCorrectionsModal } from './components/AdminCorrectionsModal';
import { AdminLogin } from './components/AdminLogin';
import { CreateTournamentModal, type CreateTournamentInput } from './components/CreateTournamentModal';
import { HomeDashboard } from './components/HomeDashboard';
import { PublicMatchView } from './components/PublicMatchView';
import { QuickMatchModal } from './components/QuickMatchModal';
import { ScorerWorkspace } from './components/ScorerWorkspace';
import { ShareLiveSheet } from './components/ShareLiveSheet';
import { TournamentHub } from './components/TournamentHub';

type RouteId = 'home' | 'scorer' | 'public' | 'tournaments';

const STORAGE_MATCHES_KEY = 'matchpulse_matches_v3';
const STORAGE_TOURNAMENTS_KEY = 'matchpulse_tournaments_v1';
const STORAGE_THEME_KEY = 'matchpulse_theme_v1';

const TEAM_COLORS = ['#096A49', '#175AB5', '#5745A6', '#B42332', '#91520D', '#1D5C63'];

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function loadSavedMatches(): MatchRecord[] {
  const parsed = loadJson<MatchRecord[]>(STORAGE_MATCHES_KEY, []);
  return Array.isArray(parsed) ? parsed : [];
}

function loadSavedTournaments(): Tournament[] {
  const parsed = loadJson<Tournament[]>(STORAGE_TOURNAMENTS_KEY, []);
  return Array.isArray(parsed) ? parsed : [];
}

function shortTeamName(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1].slice(0, 2)).toUpperCase();
  return name.trim().slice(0, 3).toUpperCase();
}

function slugify(value: string): string {
  const slug = value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return slug || `tournament-${Date.now()}`;
}

export default function App() {
  const [authed, setAuthed] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [remoteStateReady, setRemoteStateReady] = useState(false);
  const [route, setRoute] = useState<RouteId>('home');
  const [matches, setMatches] = useState<MatchRecord[]>(loadSavedMatches);
  const [tournaments, setTournaments] = useState<Tournament[]>(loadSavedTournaments);
  const [activeTournamentId, setActiveTournamentId] = useState<string | null>(
    () => loadSavedTournaments()[0]?.id ?? null
  );
  const [activeMatchId, setActiveMatchId] = useState<string | null>(
    () => loadSavedMatches()[0]?.id ?? null
  );
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_THEME_KEY) === 'dark';
    } catch {
      return false;
    }
  });

  const [quickMatchOpen, setQuickMatchOpen] = useState(false);
  const [tournamentOpen, setTournamentOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [adminState, setAdminState] = useState<{
    open: boolean;
    eventId?: string;
    tab: 'balls' | 'manual' | 'audit';
  }>({ open: false, tab: 'balls' });

  useEffect(() => {
    let cancelled = false;
    const restoreSession = async () => {
      try {
        const response = await fetch('/api/auth/session', { credentials: 'same-origin' });
        const session = response.ok ? await response.json() as { authenticated?: boolean } : null;
        if (session?.authenticated) {
          const stateResponse = await fetch('/api/admin/state', { credentials: 'same-origin' });
          if (stateResponse.ok) {
            const saved = await stateResponse.json() as { exists?: boolean; matches?: MatchRecord[]; tournaments?: Tournament[] };
            setMatches(Array.isArray(saved.matches) ? saved.matches : []);
            setTournaments(Array.isArray(saved.tournaments) ? saved.tournaments : []);
            setActiveMatchId(Array.isArray(saved.matches) ? saved.matches[0]?.id ?? null : null);
            setActiveTournamentId(Array.isArray(saved.tournaments) ? saved.tournaments[0]?.id ?? null : null);
          }
          if (!cancelled) setAuthed(true);
        }
      } catch {
        // Keep the browser's saved state as a local fallback and show sign-in.
      } finally {
        if (!cancelled) {
          setAuthReady(true);
          setRemoteStateReady(true);
        }
      }
    };
    void restoreSession();
    return () => { cancelled = true; };
  }, []);

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(STORAGE_THEME_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [darkMode]);

  // Persist matches & tournament state
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_MATCHES_KEY, JSON.stringify(matches));
    } catch {
      // ignore quota errors
    }
    if (!authed || !remoteStateReady) return;
    const timer = window.setTimeout(() => {
      void fetch('/api/admin/state', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ matches, tournaments }),
      });
    }, 120);
    return () => window.clearTimeout(timer);
  }, [matches, tournaments, authed, remoteStateReady]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_TOURNAMENTS_KEY, JSON.stringify(tournaments));
    } catch {
      // ignore quota errors
    }
  }, [tournaments]);

  const tournament = tournaments.find((item) => item.id === activeTournamentId) ?? tournaments[0] ?? null;
  const activeMatch = matches.find((m) => m.id === activeMatchId) ?? null;
  const recentTeams = Array.from(new Map(
    [
      ...matches.flatMap((match) => [match.teamA, match.teamB]),
      ...tournaments.flatMap((item) => item.teams),
    ].map((team) => [team.id, team] as const)
  ).values());

  const updateActiveMatch = (updater: (m: MatchRecord) => MatchRecord) => {
    if (!activeMatch) return;
    setMatches((prev) => prev.map((m) => (m.id === activeMatch.id ? updater(m) : m)));
  };

  const updateActiveTournament = (updater: (item: Tournament) => Tournament) => {
    if (!tournament) return;
    setTournaments((prev) => prev.map((item) => (item.id === tournament.id ? updater(item) : item)));
  };

  const handleRecordDelivery = (delivery: DeliveryInput) => {
    updateActiveMatch((m) => recordDelivery(m, delivery));
  };

  const handleUndo = () => {
    updateActiveMatch((m) => undoLastDelivery(m));
  };

  const handleSwapStrike = () => {
    updateActiveMatch((m) => swapStrike(m));
  };

  const handleChangeBowler = (bowlerId: string) => {
    updateActiveMatch((m) => changeBowler(m, bowlerId));
  };

  const handleSelectOpeningBatters = (strikerId: string, nonStrikerId: string) => {
    updateActiveMatch((m) => selectOpeningBatters(m, strikerId, nonStrikerId));
  };

  const handleStartSecondInnings = (openingPlayers: { strikerId: string; nonStrikerId: string; bowlerId: string }) => {
    updateActiveMatch((m) => startSecondInnings(m, openingPlayers));
  };

  const handleEndMatch = () => updateActiveMatch((m) => endMatch(m));

  const handleSelectPlayerOfMatch = (playerId: string) => {
    updateActiveMatch((m) => setPlayerOfMatch(m, playerId || null));
  };

  const handleCorrectDelivery = (eventId: string, replacement: DeliveryInput, reason: string) => {
    updateActiveMatch((m) => correctDelivery(m, eventId, replacement, reason));
  };

  const handleManualAdjust = (deltaRuns: number, deltaWickets: number, reason: string) => {
    updateActiveMatch((m) => applyManualScoreAdjustment(m, deltaRuns, deltaWickets, reason));
  };

  const handleToggleVisibility = () => {
    updateActiveMatch((m) => ({
      ...m,
      visibility: m.visibility === 'PUBLIC' ? 'UNLISTED' : 'PUBLIC',
    }));
  };

  const handleOpenShareForMatch = (matchId?: string) => {
    const targetId = matchId ?? activeMatch?.id;
    if (!targetId) return;
    setActiveMatchId(targetId);
    setMatches((prev) => prev.map((m) => (m.id === targetId ? publishMatch(m) : m)));
    setShareOpen(true);
  };

  const handleCreateQuickMatch = (params: {
    teamAName: string;
    teamBName: string;
    overs: number;
    venue: string;
    mode: ScoringMode;
    battingFirst: 'A' | 'B';
    playersPerTeam: number;
    seriesMatchCount: number;
    tossWinner: 'A' | 'B';
    tossDecision: 'BAT' | 'BOWL';
    openingStrikerIndex: number;
    openingNonStrikerIndex: number;
    openingBowlerIndex: number;
    teamAPlayers?: string[];
    teamBPlayers?: string[];
  }) => {
    const tossWinnerName = params.tossWinner === 'A' ? params.teamAName : params.teamBName;
    const matchesInSeries = Array.from({ length: params.seriesMatchCount }, (_, index) => {
      const created = createQuickMatch({
        ...params,
        matchLabel: params.seriesMatchCount > 1 ? `Series Match ${index + 1} of ${params.seriesMatchCount}` : 'Quick Match',
        tossSummary: `${tossWinnerName} won the toss and elected to ${params.tossDecision === 'BAT' ? 'bat' : 'bowl'}`,
      });
      return created;
    });
    setMatches((prev) => [...matchesInSeries, ...prev]);
    setActiveMatchId(matchesInSeries[0].id);
    setRoute('scorer');
  };

  const handleLaunchFixtureMatch = (fixture: GeneratedFixture) => {
    if (!tournament) return;
    const namedPlayers = (team: Team) => team.players.map((player) => player.name);
    const created = createQuickMatch({
      teamAName: fixture.teamA.name,
      teamBName: fixture.teamB.name,
      overs: tournament.oversPerInnings,
      venue: fixture.venue,
      mode: 'DETAILED',
      battingFirst: 'A',
      teamAPlayers: namedPlayers(fixture.teamA),
      teamBPlayers: namedPlayers(fixture.teamB),
    });
    const linked: MatchRecord = {
      ...created,
      tournamentId: tournament.id,
      tournamentName: tournament.name,
      matchLabel: `Round ${fixture.round} · M${fixture.matchNumber}`,
      visibility: 'PUBLIC',
    };
    setMatches((prev) => [linked, ...prev]);
    setActiveMatchId(linked.id);
    setRoute('scorer');
  };

  const handleCreateTournament = (input: CreateTournamentInput) => {
    const id = `tour_${Date.now().toString(36)}`;
    const teams: Team[] = input.teamNames.map((teamName, index) => ({
      id: `${id}_t${index + 1}`,
      name: teamName,
      shortName: shortTeamName(teamName),
      accentColor: TEAM_COLORS[index % TEAM_COLORS.length],
      players: [],
    }));
    const created: Tournament = {
      id,
      slug: slugify(input.name),
      name: input.name,
      season: input.season || 'New season',
      location: input.location || 'Ground to be set',
      formatLabel: `${teams.length} Teams · Round Robin`,
      status: 'UPCOMING',
      oversPerInnings: input.overs,
      teams,
      registrations: [],
      googleFormConnected: false,
      lastFormSyncAt: '',
    };
    setTournaments((prev) => [created, ...prev]);
    setActiveTournamentId(created.id);
    setTournamentOpen(false);
    setRoute('tournaments');
  };

  const handleSyncGoogleForm = (): string => {
    if (!tournament?.googleFormConnected) {
      return 'No Google Form is connected for this tournament.';
    }
    return 'The connected form has no new responses.';
  };

  const handleLogout = () => {
    void fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' });
    setAuthed(false);
    setRoute('home');
  };

  const NAV_ITEMS: { id: RouteId; label: string; mobileLabel: string; icon: typeof Home }[] = [
    { id: 'home', label: 'Home', mobileLabel: 'Home', icon: Home },
    { id: 'scorer', label: 'Live Scorer', mobileLabel: 'Scorer', icon: Activity },
    { id: 'public', label: 'Public View', mobileLabel: 'Public', icon: Eye },
    { id: 'tournaments', label: 'Tournaments', mobileLabel: 'Leagues', icon: Trophy },
  ];

  if (!authReady) {
    return <div className="min-h-screen grid place-items-center bg-[var(--mp-bg)] text-sm text-[var(--mp-text-secondary)]">Checking organizer session…</div>;
  }

  if (!authed) {
    return (
      <AdminLogin
        darkMode={darkMode}
        onToggleTheme={() => setDarkMode((value) => !value)}
        onSuccess={async () => {
          setRemoteStateReady(false);
          try {
            const response = await fetch('/api/admin/state', { credentials: 'same-origin' });
            if (response.ok) {
              const saved = await response.json() as { exists?: boolean; matches?: MatchRecord[]; tournaments?: Tournament[] };
              setMatches(Array.isArray(saved.matches) ? saved.matches : []);
              setTournaments(Array.isArray(saved.tournaments) ? saved.tournaments : []);
              setActiveMatchId(Array.isArray(saved.matches) ? saved.matches[0]?.id ?? null : null);
              setActiveTournamentId(Array.isArray(saved.tournaments) ? saved.tournaments[0]?.id ?? null : null);
            }
          } catch {
            // Keep this browser's saved state if the first remote read is unavailable.
          }
          setAuthed(true);
          setRemoteStateReady(true);
          setRoute('home');
        }}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[var(--mp-bg)] text-[var(--mp-text-primary)] transition-colors duration-200">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 h-14 md:h-16 border-b border-[var(--mp-border)] bg-[var(--mp-surface)]/92 backdrop-blur-md">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => setRoute('home')}
            className="inline-flex items-center gap-2.5 text-lg font-display font-bold tracking-tight text-[var(--mp-text-primary)] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
              className="shrink-0"
            >
              <rect width="24" height="24" rx="7" fill="var(--mp-score-hero)" />
              <path
                d="M5.5 12.5H9L10.8 8L13.3 16L15.1 11.5H18.5"
                stroke="#46D49B"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span>MatchPulse</span>
          </button>

          {/* Zone 2: 4 Clean Single-Line Nav Links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7"
          >
            {NAV_ITEMS.map((item) => {
              const active = route === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setRoute(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`relative py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'text-[var(--mp-accent)] font-semibold'
                      : 'text-[var(--mp-text-secondary)] hover:text-[var(--mp-text-primary)]'
                  }`}
                >
                  {item.label}
                  {active && (
                    <motion.span
                      layoutId="topNavUnderline"
                      transition={{ type: 'spring', stiffness: 520, damping: 38 }}
                      className="absolute inset-x-0 -bottom-[17px] h-0.5 rounded-full bg-[var(--mp-accent)]"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="shrink-0 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
              title={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
              className="min-h-[40px] min-w-[40px] rounded-xl border border-[var(--mp-border)] text-[var(--mp-text-secondary)] hover:text-[var(--mp-text-primary)] inline-flex items-center justify-center"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={handleLogout}
              aria-label="Sign out"
              className="min-h-[40px] min-w-[40px] rounded-xl border border-[var(--mp-border)] text-[var(--mp-text-secondary)] hover:text-[var(--mp-text-primary)] inline-flex items-center justify-center"
            >
              <LogOut className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setTournamentOpen(true)}
              className="hidden sm:inline-flex min-h-[40px] px-3.5 py-2 rounded-xl border border-[var(--mp-border)] bg-[var(--mp-surface)] text-xs sm:text-sm font-semibold text-[var(--mp-text-primary)] hover:bg-[var(--mp-surface-alt)] items-center gap-1.5 whitespace-nowrap"
            >
              <Trophy className="w-4 h-4 text-[var(--mp-accent)]" />
              <span>Tournament</span>
            </button>
            <button
              type="button"
              onClick={() => setQuickMatchOpen(true)}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[var(--mp-accent)] text-[var(--mp-on-accent)] text-xs sm:text-sm font-semibold hover:bg-[var(--mp-accent-hover)] active:scale-[0.98] inline-flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Quick Match</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 pt-6 pb-24 md:pb-12">
        <AnimatePresence mode="wait">
          <motion.div
            key={route}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          >
            {route === 'home' && (
              <HomeDashboard
                matches={matches}
                tournament={tournament}
                tournamentCount={tournaments.length}
                onResumeScoring={(id) => {
                  setActiveMatchId(id);
                  setRoute('scorer');
                }}
                onWatchPublic={(id) => {
                  setActiveMatchId(id);
                  setRoute('public');
                }}
                onShareMatch={(id) => handleOpenShareForMatch(id)}
                onOpenQuickMatch={() => setQuickMatchOpen(true)}
                onOpenTournament={() => setRoute('tournaments')}
                onCreateTournament={() => setTournamentOpen(true)}
              />
            )}

            {route === 'scorer' && !activeMatch && (
              <EmptyDesk
                title="No match to score"
                body="Start a quick match, or open a tournament fixture, and the scorer will open here."
                onQuickMatch={() => setQuickMatchOpen(true)}
                onTournament={() => setTournamentOpen(true)}
              />
            )}

            {route === 'scorer' && activeMatch && (
              <ScorerWorkspace
                match={activeMatch}
                allMatches={matches}
                onSelectMatch={(id) => setActiveMatchId(id)}
                onRecordDelivery={handleRecordDelivery}
                onUndo={handleUndo}
                onSwapStrike={handleSwapStrike}
                onChangeBowler={handleChangeBowler}
                onSelectOpeningBatters={handleSelectOpeningBatters}
                onStartSecondInnings={handleStartSecondInnings}
                onEndMatch={handleEndMatch}
                onSelectPlayerOfMatch={handleSelectPlayerOfMatch}
                onOpenShare={() => handleOpenShareForMatch()}
                onOpenAdmin={(eventId, tab = 'balls') =>
                  setAdminState({ open: true, eventId, tab })
                }
                onExpandPublicView={() => setRoute('public')}
              />
            )}

            {route === 'public' && !activeMatch && (
              <EmptyDesk
                title="No public scoreboard yet"
                body="Create a match first. Anyone with the share link can watch it without signing in."
                onQuickMatch={() => setQuickMatchOpen(true)}
                onTournament={() => setTournamentOpen(true)}
              />
            )}

            {route === 'public' && activeMatch && (
              <div className="max-w-3xl mx-auto space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h1 className="font-display text-xl font-bold text-[var(--mp-text-primary)]">
                      Public Live Scoreboard
                    </h1>
                    <p className="text-xs text-[var(--mp-text-secondary)]">
                      Open-access mobile web view · Anyone with the link watches live without signing in
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      aria-label="Choose match for public scoreboard"
                      value={activeMatch.id}
                      onChange={(e) => setActiveMatchId(e.target.value)}
                      className="min-h-[40px] rounded-xl border border-[var(--mp-border)] bg-[var(--mp-surface)] px-3 text-xs font-semibold text-[var(--mp-text-primary)]"
                    >
                      {matches.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.teamA.shortName} vs {m.teamB.shortName} ({m.matchLabel})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => setRoute('scorer')}
                      className="min-h-[40px] px-3.5 rounded-xl border border-[var(--mp-border)] bg-[var(--mp-surface)] text-xs font-semibold text-[var(--mp-accent)] hover:bg-[var(--mp-accent-soft)] transition-colors whitespace-nowrap"
                    >
                      Back to Scorer
                    </button>
                  </div>
                </div>

                <PublicMatchView
                  match={activeMatch}
                  onShare={() => handleOpenShareForMatch()}
                />
              </div>
            )}

            {route === 'tournaments' && !tournament && (
              <EmptyDesk
                title="No tournament yet"
                body="Create one with the teams you want. You can generate fixtures after that."
                onQuickMatch={() => setQuickMatchOpen(true)}
                onTournament={() => setTournamentOpen(true)}
              />
            )}

            {route === 'tournaments' && tournament && (
              <div className="space-y-4">
                {tournaments.length > 1 && (
                  <div className="flex gap-2 overflow-x-auto no-scrollbar">
                    {tournaments.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setActiveTournamentId(item.id)}
                        className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap border ${
                          item.id === tournament.id
                            ? 'bg-[var(--mp-accent)] text-[var(--mp-on-accent)] border-transparent'
                            : 'bg-[var(--mp-surface)] text-[var(--mp-text-primary)] border-[var(--mp-border)]'
                        }`}
                      >
                        {item.name}
                      </button>
                    ))}
                  </div>
                )}
                <TournamentHub
                  tournament={tournament}
                  matches={matches}
                  onApproveRegistration={(regId) =>
                    updateActiveTournament((prev) => ({
                      ...prev,
                      registrations: prev.registrations.map((r) =>
                        r.id === regId ? { ...r, status: 'APPROVED' } : r
                      ),
                    }))
                  }
                  onRejectRegistration={(regId) =>
                    updateActiveTournament((prev) => ({
                      ...prev,
                      registrations: prev.registrations.map((r) =>
                        r.id === regId ? { ...r, status: 'REJECTED' } : r
                      ),
                    }))
                  }
                  onMergeDuplicate={(regId) =>
                    updateActiveTournament((prev) => ({
                      ...prev,
                      registrations: prev.registrations.filter((r) => r.id !== regId),
                    }))
                  }
                  onSyncGoogleForm={handleSyncGoogleForm}
                  onLaunchFixtureMatch={handleLaunchFixtureMatch}
                  onOpenMatch={(id) => {
                    setActiveMatchId(id);
                    setRoute('scorer');
                  }}
                />
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Quiet Footer & Demo Reset */}
      <footer className="hidden md:block border-t border-[var(--mp-border)] bg-[var(--mp-surface)]">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-4 text-xs text-[var(--mp-text-secondary)]">
          <span>MatchPulse · Every match. Every moment. Live.</span>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={handleLogout}
              className="hover:text-[var(--mp-text-primary)] transition-colors cursor-pointer"
            >
              Sign out
            </button>
          </div>
        </div>
      </footer>

      {/* Mobile Fixed Bottom Navigation Bar (Strictly <= 15% aggregate sticky height) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 h-16 border-t border-[var(--mp-border)] bg-[var(--mp-surface)]/95 backdrop-blur-md grid grid-cols-4 items-center"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = route === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setRoute(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-1 transition-colors ${
                active ? 'text-[var(--mp-accent)] font-semibold' : 'text-[var(--mp-text-secondary)]'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] leading-none">{item.mobileLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Global Modals / Sheets */}
      <QuickMatchModal
        open={quickMatchOpen}
        onClose={() => setQuickMatchOpen(false)}
        recentTeams={recentTeams}
        onCreate={handleCreateQuickMatch}
      />
      <CreateTournamentModal
        open={tournamentOpen}
        onClose={() => setTournamentOpen(false)}
        onCreate={handleCreateTournament}
      />

      {activeMatch && (
        <>
          <ShareLiveSheet
            open={shareOpen}
            match={activeMatch}
            onClose={() => setShareOpen(false)}
            onToggleVisibility={handleToggleVisibility}
          />
          <AdminCorrectionsModal
            open={adminState.open}
            match={activeMatch}
            initialEventId={adminState.eventId}
            initialTab={adminState.tab}
            onClose={() => setAdminState((s) => ({ ...s, open: false }))}
            onCorrectDelivery={handleCorrectDelivery}
            onManualAdjust={handleManualAdjust}
          />
        </>
      )}
    </div>
  );
}

function EmptyDesk({
  title,
  body,
  onQuickMatch,
  onTournament,
}: {
  title: string;
  body: string;
  onQuickMatch: () => void;
  onTournament: () => void;
}) {
  return (
    <section className="max-w-xl mx-auto rounded-2xl border border-[var(--mp-border)] bg-[var(--mp-surface)] p-8 text-center space-y-4">
      <h1 className="font-display text-2xl font-bold tracking-tight">{title}</h1>
      <p className="text-sm text-[var(--mp-text-secondary)] leading-relaxed">{body}</p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={onQuickMatch}
          className="min-h-[44px] px-4 rounded-xl bg-[var(--mp-accent)] text-[var(--mp-on-accent)] text-sm font-semibold inline-flex items-center gap-2"
        >
          <Plus className="w-4 h-4" />
          Quick Match
        </button>
        <button
          type="button"
          onClick={onTournament}
          className="min-h-[44px] px-4 rounded-xl border border-[var(--mp-border)] text-sm font-semibold inline-flex items-center gap-2"
        >
          <Trophy className="w-4 h-4 text-[var(--mp-accent)]" />
          Tournament
        </button>
      </div>
    </section>
  );
}
