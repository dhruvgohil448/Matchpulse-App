import { useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  ChevronRight,
  Eye,
  Plus,
  Search,
  Share2,
  Trophy,
} from 'lucide-react';
import { getActiveProjection, projectInnings } from '../domain/cricketEngine';
import type { MatchRecord, Tournament } from '../domain/types';
import { BallChip } from './BallChip';

interface HomeDashboardProps {
  matches: MatchRecord[];
  tournament: Tournament | null;
  tournamentCount: number;
  onResumeScoring: (matchId: string) => void;
  onWatchPublic: (matchId: string) => void;
  onShareMatch: (matchId: string) => void;
  onOpenQuickMatch: () => void;
  onOpenTournament: () => void;
  onCreateTournament: () => void;
}

type MatchFilter = 'ALL' | 'LIVE' | 'SCHEDULED' | 'COMPLETED';

export function HomeDashboard({
  matches,
  tournament,
  tournamentCount,
  onResumeScoring,
  onWatchPublic,
  onShareMatch,
  onOpenQuickMatch,
  onOpenTournament,
  onCreateTournament,
}: HomeDashboardProps) {
  const [filter, setFilter] = useState<MatchFilter>('ALL');
  const [search, setSearch] = useState('');

  const featuredMatch =
    matches.find((m) => m.status === 'LIVE') ?? matches[0];
  const featuredProj = featuredMatch ? getActiveProjection(featuredMatch) : null;

  const filteredMatches = matches.filter((m) => {
    const matchesStatus =
      filter === 'ALL'
        ? true
        : filter === 'LIVE'
          ? m.status === 'LIVE' || m.status === 'INNINGS_BREAK'
          : m.status === filter;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      m.teamA.name.toLowerCase().includes(q) ||
      m.teamB.name.toLowerCase().includes(q) ||
      m.venue.toLowerCase().includes(q) ||
      (m.tournamentName ?? 'quick match').toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

  const liveCount = matches.filter(
    (m) => m.status === 'LIVE' || m.status === 'INNINGS_BREAK'
  ).length;

  return (
    <div className="space-y-10">
      {!featuredMatch && (
        <section aria-label="Empty match desk" className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45 }} className="lg:col-span-8 mp-turf-hero rounded-3xl p-6 sm:p-8 text-[var(--mp-on-score-hero)] flex flex-col justify-between min-h-[300px] shadow-[0_24px_70px_rgba(17,30,53,0.24)]">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/5 px-3 py-1.5 text-[10px] font-extrabold tracking-[0.18em] text-[var(--mp-bronze)]">
                <Trophy className="h-3.5 w-3.5" /> CRICKET · MATCH DAY
              </div>
              <p className="text-xs font-bold tracking-wide text-[var(--mp-on-score-hero-muted)] mt-4">Nothing live yet · your ground is ready</p>
              <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight mt-2 max-w-2xl leading-[1.08]">
                Every great innings starts <span className="text-[var(--mp-bronze)]">one ball</span> at a time.
              </h1>
              <p className="text-sm text-[var(--mp-on-score-hero-muted)] mt-4 max-w-lg leading-relaxed">
                Set your teams, call the toss, and bring every boundary, wicket, and last-over finish to life.
              </p>
            </div>
            <div className="mt-8 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={onOpenQuickMatch}
                className="mp-primary-action min-h-[46px] px-5 py-2.5 rounded-xl text-[var(--mp-on-accent)] text-sm font-extrabold hover:brightness-105 inline-flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                <span>Start Quick Match</span>
              </button>
              <button
                type="button"
                onClick={onCreateTournament}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-white/10 text-white text-sm font-semibold hover:bg-white/15 inline-flex items-center gap-2"
              >
                <Trophy className="w-4 h-4" />
                <span>Create Tournament</span>
              </button>
            </div>
          </motion.div>
          <div className="mp-marble-card mp-card-lift lg:col-span-4 rounded-3xl border border-[var(--mp-border)] p-6 flex flex-col justify-between gap-6">
            <div>
              <p className="mp-accent-overline">Written in the scorebook</p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight mt-2">
                Your match. Your moment.
              </h2>
              <p className="text-sm text-[var(--mp-text-secondary)] mt-2 leading-relaxed">
                Build a tournament, command the scorer, and let supporters follow the contest from anywhere.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-4 pt-3 border-t border-[var(--mp-border)]">
              <div>
                <p className="text-xs text-[var(--mp-text-secondary)]">Matches</p>
                <p className="font-display text-2xl font-bold tabular-nums mt-0.5">0</p>
              </div>
              <div>
                <p className="text-xs text-[var(--mp-text-secondary)]">Tournaments</p>
                <p className="font-display text-2xl font-bold tabular-nums mt-0.5">
                  {tournamentCount}
                </p>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Primary Hero Anchor: Featured Live Match + Quick Action Entry */}
      {featuredMatch && featuredProj && (
        <section aria-label="Featured live match" className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45 }} className="lg:col-span-8 mp-turf-hero mp-scoreboard-hero rounded-3xl p-6 sm:p-7 text-[var(--mp-on-score-hero)] flex flex-col justify-between shadow-[0_24px_70px_rgba(17,30,53,0.24)]">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--mp-on-score-hero-muted)]">
                <span>
                  {featuredMatch.tournamentName ?? 'Standalone Quick Match'} · {featuredMatch.matchLabel} · {featuredMatch.venue}
                </span>
                <span className="mp-live-pulse rounded-full border border-[var(--mp-bronze)]/35 bg-white/5 px-2.5 py-1 font-bold text-[var(--mp-bronze)]">
                  Live now
                </span>
              </div>

              <div className="mt-5 grid grid-cols-1 sm:grid-cols-12 gap-4 items-end">
                <div className="sm:col-span-7">
                  <p className="text-sm font-medium text-[var(--mp-on-score-hero-muted)]">
                    {featuredProj.battingTeam.name} vs {featuredProj.bowlingTeam.name}
                  </p>
                  <div className="flex items-baseline gap-3 mt-1.5">
                    <span className="font-display text-5xl sm:text-6xl font-bold tracking-tight tabular-nums leading-none">
                      {featuredProj.runs}/{featuredProj.wickets}
                    </span>
                    <span className="font-mono-num text-base text-[var(--mp-on-score-hero-muted)]">
                      ({featuredProj.oversDisplay}/{featuredMatch.rules.oversPerInnings} ov)
                    </span>
                  </div>
                </div>

                <div className="sm:col-span-5 sm:text-right space-y-1">
                  <p className="text-sm font-medium text-[var(--mp-on-score-hero)]">
                    {featuredProj.striker
                      ? `${featuredProj.striker.shortName}* ${featuredProj.striker.runs} (${featuredProj.striker.balls})`
                      : 'Quick-score active'}
                  </p>
                  <p className="font-mono-num text-xs text-[var(--mp-on-score-hero-muted)]">
                    CRR {featuredProj.crr.toFixed(2)}
                    {featuredProj.target !== undefined
                      ? ` · Need ${featuredProj.runsNeeded} off ${featuredProj.ballsRemaining}`
                      : ` · Partnership ${featuredProj.partnershipRuns} (${featuredProj.partnershipBalls})`}
                  </p>
                </div>
              </div>

              {/* Recent balls strip */}
              <div className="mt-5 pt-4 border-t border-white/10 flex items-center gap-2 overflow-x-auto no-scrollbar">
                <span className="text-xs text-[var(--mp-on-score-hero-muted)] shrink-0">
                  This over
                </span>
                {featuredProj.currentOverBalls.map((b) => (
                  <BallChip key={b.eventId} ball={b} size="sm" onHero animateEntrance={false} />
                ))}
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onResumeScoring(featuredMatch.id)}
                className="mp-primary-action min-h-[44px] px-5 py-2.5 rounded-xl text-[var(--mp-on-accent)] text-sm font-extrabold hover:brightness-105 active:scale-[0.98] inline-flex items-center gap-2 transition-all whitespace-nowrap"
              >
                <span>Resume Scoring</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onWatchPublic(featuredMatch.id)}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white/10 text-white text-sm font-semibold hover:bg-white/15 inline-flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <Eye className="w-4 h-4" />
                <span>Public Scoreboard</span>
              </button>
              <button
                type="button"
                onClick={() => onShareMatch(featuredMatch.id)}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white/10 text-white text-sm font-semibold hover:bg-white/15 inline-flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <Share2 className="w-4 h-4" />
                <span>Share Link</span>
              </button>
            </div>
          </motion.div>

          {/* Right Action Column: Quick Match & Tournament Overview */}
          <div className="mp-marble-card mp-card-lift lg:col-span-4 rounded-3xl border border-[var(--mp-border)] p-6 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <div>
                <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--mp-text-primary)]">
                  Every match. Every moment. Live.
                </h1>
                <p className="text-sm text-[var(--mp-text-secondary)] mt-2 leading-relaxed">
                  Score local, box, or league cricket with one tap and publish an instant live link anyone can watch without signing in.
                </p>
              </div>

              <div className="pt-3 border-t border-[var(--mp-border)] grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-[var(--mp-text-secondary)]">Live matches</p>
                  <p className="font-display text-2xl font-bold text-[var(--mp-text-primary)] tabular-nums mt-0.5">
                    {liveCount}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[var(--mp-text-secondary)]">League teams</p>
                  <p className="font-display text-2xl font-bold text-[var(--mp-text-primary)] tabular-nums mt-0.5">
                    {tournament?.teams.length ?? 0}
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={onOpenQuickMatch}
                className="mp-primary-action w-full min-h-[46px] px-4 py-2.5 rounded-xl text-[var(--mp-on-accent)] text-sm font-extrabold inline-flex items-center justify-center gap-2"
              >
                <Plus className="w-4 h-4" />
                <span>Start Quick Match</span>
              </button>
              <button
                type="button"
                onClick={tournament ? onOpenTournament : onCreateTournament}
                className="w-full min-h-[46px] px-4 py-2.5 rounded-xl border border-[var(--mp-border)] bg-[var(--mp-surface-alt)]/50 text-[var(--mp-text-primary)] text-sm font-semibold hover:bg-[var(--mp-surface-alt)] inline-flex items-center justify-between transition-colors"
              >
                <span className="inline-flex items-center gap-2 truncate">
                  <Trophy className="w-4 h-4 text-[var(--mp-accent)] shrink-0" />
                  <span className="truncate">
                    {tournament ? tournament.name : 'Create a tournament'}
                  </span>
                </span>
                <ChevronRight className="w-4 h-4 text-[var(--mp-text-secondary)] shrink-0" />
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Match Directory with Search & Status Filter */}
      <section aria-label="Matches directory" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="mp-accent-overline">Match centre</p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[var(--mp-text-primary)] mt-1">
              Matches &amp; results
            </h2>
            <p className="text-xs text-[var(--mp-text-secondary)] mt-0.5">
              Standalone quick matches and league fixtures on one unified engine
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Search input */}
            <div className="relative flex-1 sm:w-56">
              <Search className="w-4 h-4 text-[var(--mp-text-secondary)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Search matches"
                placeholder="Search team or ground"
                className="w-full min-h-[40px] pl-9 pr-3 rounded-xl border border-[var(--mp-border)] bg-[var(--mp-surface)] text-xs text-[var(--mp-text-primary)]"
              />
            </div>

            {/* Segmented Filter */}
            <div
              role="group"
              aria-label="Filter matches by status"
              className="inline-flex items-center p-1 rounded-xl bg-[var(--mp-surface-alt)] gap-0.5"
            >
              {(
                [
                  { id: 'ALL', label: 'All' },
                  { id: 'LIVE', label: 'Live' },
                  { id: 'SCHEDULED', label: 'Upcoming' },
                  { id: 'COMPLETED', label: 'Results' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setFilter(item.id)}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    filter === item.id
                      ? 'bg-[var(--mp-surface)] text-[var(--mp-text-primary)] shadow-xs'
                      : 'text-[var(--mp-text-secondary)] hover:text-[var(--mp-text-primary)]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {filteredMatches.length === 0 ? (
          <div className="mp-marble-card rounded-3xl border border-[var(--mp-border)] p-10 text-center space-y-3">
            <p className="text-sm font-semibold text-[var(--mp-text-primary)]">
              {matches.length === 0 ? 'No matches yet' : 'No matches match your filter'}
            </p>
            <p className="text-xs text-[var(--mp-text-secondary)]">
              {matches.length === 0
                ? 'Start a quick match or build a tournament when you are ready.'
                : 'Clear your search or start a brand new Quick Match right away.'}
            </p>
            {matches.length === 0 ? (
              <button
                type="button"
                onClick={onOpenQuickMatch}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-[var(--mp-accent)] text-[var(--mp-on-accent)] text-xs font-semibold"
              >
                Start Quick Match
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setFilter('ALL');
                  setSearch('');
                }}
                className="min-h-[40px] px-4 py-2 rounded-xl border border-[var(--mp-border)] text-xs font-semibold text-[var(--mp-text-primary)] hover:bg-[var(--mp-surface-alt)]"
              >
                Reset filters
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredMatches.map((m, index) => {
              const p1 = projectInnings(m, 1);
              const p2 = projectInnings(m, 2);
              const activeP = getActiveProjection(m);
              const teamAScore =
                p1?.battingTeam.id === m.teamA.id
                  ? p1
                  : p2?.battingTeam.id === m.teamA.id
                    ? p2
                    : null;
              const teamBScore =
                p1?.battingTeam.id === m.teamB.id
                  ? p1
                  : p2?.battingTeam.id === m.teamB.id
                    ? p2
                    : null;

              return (
                <motion.article
                  key={m.id}
                  layout
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ type: 'spring', stiffness: 240, damping: 24, delay: Math.min(index * 0.045, 0.24) }}
                  className="mp-marble-card mp-card-lift rounded-3xl border border-[var(--mp-border)] bg-[var(--mp-surface)] p-5 flex flex-col justify-between gap-4 hover:border-[var(--mp-accent)]/50"
                >
                  <div className="space-y-3.5">
                    <div className="flex items-center justify-between gap-2 text-xs text-[var(--mp-text-secondary)]">
                      <span className="truncate">
                        {m.tournamentName ?? 'Quick Match'} · {m.matchLabel} · {m.venue}
                      </span>
                      <span
                        className={`font-semibold shrink-0 ${
                          m.status === 'LIVE'
                            ? 'text-[var(--mp-accent)]'
                            : m.status === 'COMPLETED'
                              ? 'text-[var(--mp-text-primary)]'
                              : 'text-[var(--mp-text-secondary)]'
                        }`}
                      >
                        {m.status === 'LIVE'
                          ? 'Live'
                          : m.status === 'INNINGS_BREAK'
                            ? 'Innings Break'
                            : m.status === 'COMPLETED'
                              ? 'Completed'
                              : 'Scheduled'}
                      </span>
                    </div>

                    {/* Two Team Score Rows */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-3">
                        <span className="font-semibold text-sm text-[var(--mp-text-primary)]">
                          {m.teamA.name}
                        </span>
                        <span className="font-mono-num text-sm font-bold text-[var(--mp-text-primary)]">
                          {teamAScore && (teamAScore.legalBalls > 0 || teamAScore.runs > 0)
                            ? `${teamAScore.runs}/${teamAScore.wickets} (${teamAScore.oversDisplay})`
                            : 'Yet to bat'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <span className="font-semibold text-sm text-[var(--mp-text-primary)]">
                          {m.teamB.name}
                        </span>
                        <span className="font-mono-num text-sm font-bold text-[var(--mp-text-primary)]">
                          {teamBScore && (teamBScore.legalBalls > 0 || teamBScore.runs > 0)
                            ? `${teamBScore.runs}/${teamBScore.wickets} (${teamBScore.oversDisplay})`
                            : 'Yet to bat'}
                        </span>
                      </div>
                    </div>

                    {/* Summary Line */}
                    <p className="text-xs text-[var(--mp-text-secondary)] pt-2 border-t border-[var(--mp-border)]/70">
                      {m.status === 'COMPLETED' && m.resultSummary
                        ? m.resultSummary
                        : activeP?.target !== undefined
                          ? `${activeP.battingTeam.shortName} need ${activeP.runsNeeded} runs in ${activeP.ballsRemaining} balls · RRR ${(activeP.requiredRunRate ?? 0).toFixed(2)}`
                          : m.status === 'SCHEDULED'
                            ? `${m.rules.label} · ${m.tossSummary ?? 'Scheduled'}`
                            : activeP
                              ? `CRR ${activeP.crr.toFixed(2)} · ${m.rules.oversPerInnings} overs match`
                              : m.rules.label}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onResumeScoring(m.id)}
                        className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[var(--mp-accent-soft)] text-[var(--mp-accent)] text-xs font-semibold hover:brightness-95 transition-all whitespace-nowrap"
                      >
                        {m.status === 'COMPLETED'
                          ? 'Inspect Match'
                          : m.status === 'SCHEDULED'
                            ? 'Start Scoring'
                            : 'Score Live'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onWatchPublic(m.id)}
                        className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-[var(--mp-border)] bg-[var(--mp-surface)] text-[var(--mp-text-primary)] text-xs font-semibold hover:bg-[var(--mp-surface-alt)] transition-colors whitespace-nowrap"
                      >
                        Public View
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => onShareMatch(m.id)}
                      aria-label={`Share ${m.teamA.name} vs ${m.teamB.name}`}
                      className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-xl text-[var(--mp-text-secondary)] hover:text-[var(--mp-text-primary)] hover:bg-[var(--mp-surface-alt)] transition-colors"
                    >
                      <Share2 className="w-4 h-4" />
                    </button>
                  </div>
                </motion.article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
