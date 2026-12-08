import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  Eye,
  Home,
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
  publishMatch,
  recordDelivery,
  startSecondInnings,
  swapStrike,
  undoLastDelivery,
} from './domain/cricketEngine';
import { createInitialMatches, createInitialTournament } from './domain/seedData';
import type { DeliveryInput, GeneratedFixture, MatchRecord, ScoringMode, Tournament } from './domain/types';
import { AdminCorrectionsModal } from './components/AdminCorrectionsModal';
import { HomeDashboard } from './components/HomeDashboard';
import { PublicMatchView } from './components/PublicMatchView';
import { QuickMatchModal } from './components/QuickMatchModal';
import { ScorerWorkspace } from './components/ScorerWorkspace';
import { ShareLiveSheet } from './components/ShareLiveSheet';
import { TournamentHub } from './components/TournamentHub';

type RouteId = 'home' | 'scorer' | 'public' | 'tournaments';

const STORAGE_MATCHES_KEY = 'matchpulse_matches_v2';
const STORAGE_TOURNAMENT_KEY = 'matchpulse_tournament_v1';
const STORAGE_THEME_KEY = 'matchpulse_theme_v1';

const SIMULATED_FORM_SUBMISSIONS = [
  {
    externalResponseId: 'gf_resp_9935',
    playerName: 'Devraj Solanki',
    role: 'All-rounder' as const,
    preferredTeam: 'Royal Strikers',
  },
  {
    externalResponseId: 'gf_resp_9936',
    playerName: 'Pratik Chavan',
    role: 'Batter' as const,
    preferredTeam: 'Metro Blasters',
  },
];

function loadSavedMatches(): MatchRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_MATCHES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as MatchRecord[];
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // fallback to seed
  }
  return createInitialMatches();
}

function loadSavedTournament(): Tournament {
  try {
    const raw = localStorage.getItem(STORAGE_TOURNAMENT_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Tournament;
      if (parsed && parsed.id) return parsed;
    }
  } catch {
    // fallback to seed
  }
  return createInitialTournament();
}

export default function App() {
  const [route, setRoute] = useState<RouteId>('scorer');
  const [matches, setMatches] = useState<MatchRecord[]>(loadSavedMatches);
  const [tournament, setTournament] = useState<Tournament>(loadSavedTournament);
  const [activeMatchId, setActiveMatchId] = useState<string>(() => loadSavedMatches()[0]?.id ?? 'match_04');
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_THEME_KEY) === 'dark';
    } catch {
      return false;
    }
  });

  const [quickMatchOpen, setQuickMatchOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [adminState, setAdminState] = useState<{
    open: boolean;
    eventId?: string;
    tab: 'balls' | 'manual' | 'audit';
  }>({ open: false, tab: 'balls' });
  const [formSyncCursor, setFormSyncCursor] = useState(0);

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
  }, [matches]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_TOURNAMENT_KEY, JSON.stringify(tournament));
    } catch {
      // ignore quota errors
    }
  }, [tournament]);

  const activeMatch = matches.find((m) => m.id === activeMatchId) ?? matches[0];

  const updateActiveMatch = (updater: (m: MatchRecord) => MatchRecord) => {
    setMatches((prev) => prev.map((m) => (m.id === activeMatch.id ? updater(m) : m)));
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

  const handleStartSecondInnings = () => {
    updateActiveMatch((m) => startSecondInnings(m));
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
    if (matchId) setActiveMatchId(matchId);
    setMatches((prev) =>
      prev.map((m) => (m.id === (matchId ?? activeMatch.id) ? publishMatch(m) : m))
    );
    setShareOpen(true);
  };

  const handleCreateQuickMatch = (params: {
    teamAName: string;
    teamBName: string;
    overs: number;
    venue: string;
    mode: ScoringMode;
    battingFirst: 'A' | 'B';
  }) => {
    const created = createQuickMatch(params);
    setMatches((prev) => [created, ...prev]);
    setActiveMatchId(created.id);
    setRoute('scorer');
  };

  const handleLaunchFixtureMatch = (fixture: GeneratedFixture) => {
    const created = createQuickMatch({
      teamAName: fixture.teamA.name,
      teamBName: fixture.teamB.name,
      overs: tournament.oversPerInnings,
      venue: fixture.venue,
      mode: 'DETAILED',
      battingFirst: 'A',
      teamAPlayers: fixture.teamA.players.map((p) => p.name),
      teamBPlayers: fixture.teamB.players.map((p) => p.name),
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

  const handleSyncGoogleForm = (): string => {
    const candidate = SIMULATED_FORM_SUBMISSIONS[formSyncCursor % SIMULATED_FORM_SUBMISSIONS.length];
    const alreadyExists = tournament.registrations.some(
      (r) => r.externalResponseId === candidate.externalResponseId
    );
    if (alreadyExists) {
      return `Form sync checked — ${candidate.externalResponseId} already imported (deduplicated).`;
    }
    setFormSyncCursor((c) => c + 1);
    setTournament((prev) => ({
      ...prev,
      lastFormSyncAt: new Date().toISOString(),
      registrations: [
        {
          id: `reg_${Date.now()}`,
          externalResponseId: candidate.externalResponseId,
          source: 'GOOGLE_FORM',
          playerName: candidate.playerName,
          role: candidate.role,
          preferredTeam: candidate.preferredTeam,
          submittedAt: new Date().toISOString(),
          status: 'PENDING',
        },
        ...prev.registrations,
      ],
    }));
    return `Imported new Google Form submission: ${candidate.playerName} (${candidate.preferredTeam}).`;
  };

  const handleResetDemo = () => {
    const freshMatches = createInitialMatches();
    const freshTournament = createInitialTournament();
    setMatches(freshMatches);
    setTournament(freshTournament);
    setActiveMatchId(freshMatches[0].id);
    setFormSyncCursor(0);
  };

  const NAV_ITEMS: { id: RouteId; label: string; mobileLabel: string; icon: typeof Home }[] = [
    { id: 'home', label: 'Home', mobileLabel: 'Home', icon: Home },
    { id: 'scorer', label: 'Live Scorer', mobileLabel: 'Scorer', icon: Activity },
    { id: 'public', label: 'Public View', mobileLabel: 'Public', icon: Eye },
    { id: 'tournaments', label: 'Tournaments', mobileLabel: 'Leagues', icon: Trophy },
  ];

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
          <div className="shrink-0">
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
                onStartSecondInnings={handleStartSecondInnings}
                onOpenShare={() => handleOpenShareForMatch()}
                onOpenAdmin={(eventId, tab = 'balls') =>
                  setAdminState({ open: true, eventId, tab })
                }
                onExpandPublicView={() => setRoute('public')}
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

            {route === 'tournaments' && (
              <TournamentHub
                tournament={tournament}
                matches={matches}
                onApproveRegistration={(regId) =>
                  setTournament((prev) => ({
                    ...prev,
                    registrations: prev.registrations.map((r) =>
                      r.id === regId ? { ...r, status: 'APPROVED' } : r
                    ),
                  }))
                }
                onRejectRegistration={(regId) =>
                  setTournament((prev) => ({
                    ...prev,
                    registrations: prev.registrations.map((r) =>
                      r.id === regId ? { ...r, status: 'REJECTED' } : r
                    ),
                  }))
                }
                onMergeDuplicate={(regId) =>
                  setTournament((prev) => ({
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
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Quiet Footer with Theme Preference & Demo Reset */}
      <footer className="hidden md:block border-t border-[var(--mp-border)] bg-[var(--mp-surface)]">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-4 text-xs text-[var(--mp-text-secondary)]">
          <span>MatchPulse · Every match. Every moment. Live.</span>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={handleResetDemo}
              className="hover:text-[var(--mp-text-primary)] transition-colors cursor-pointer"
            >
              Reset sample matches
            </button>
            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
              className="inline-flex items-center gap-1.5 font-semibold text-[var(--mp-text-primary)] hover:text-[var(--mp-accent)] transition-colors cursor-pointer"
            >
              {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              <span>{darkMode ? 'Light theme' : 'Dark theme'}</span>
            </button>
          </div>
        </div>
      </footer>

      {/* Mobile Fixed Bottom Navigation Bar (Strictly <= 15% aggregate sticky height) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 h-16 border-t border-[var(--mp-border)] bg-[var(--mp-surface)]/95 backdrop-blur-md grid grid-cols-5 items-center"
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
        <button
          type="button"
          onClick={() => setDarkMode((d) => !d)}
          aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
          className="min-h-[48px] flex flex-col items-center justify-center gap-1 text-[var(--mp-text-secondary)]"
        >
          {darkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
          <span className="text-[10px] leading-none">{darkMode ? 'Light' : 'Dark'}</span>
        </button>
      </nav>

      {/* Global Modals / Sheets */}
      <QuickMatchModal
        open={quickMatchOpen}
        onClose={() => setQuickMatchOpen(false)}
        onCreate={handleCreateQuickMatch}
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
