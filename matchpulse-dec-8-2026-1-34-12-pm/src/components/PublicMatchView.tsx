import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Share2, ExternalLink, Trophy } from 'lucide-react';
import { projectInnings } from '../domain/cricketEngine';
import type { CelebrationKind, MatchRecord } from '../domain/types';
import { publicMatchUrl } from '../lib/publicLink';
import { AnimatedScoreNumber } from './AnimatedScoreNumber';
import { BallChip } from './BallChip';
import { PlayerOfMatchImpact } from './PlayerOfMatchImpact';

interface PublicMatchViewProps {
  match: MatchRecord;
  compact?: boolean;
  onShare: () => void;
  onExpandFull?: () => void;
}

type ViewerTab = 'live' | 'scorecard' | 'overs' | 'info';

const CELEBRATION_STYLES: Record<
  Exclude<CelebrationKind, 'NONE'>,
  { bg: string; text: string; ring: string; label: string }
> = {
  FOUR: {
    bg: 'bg-[var(--mp-accent-soft)]',
    text: 'text-[var(--mp-accent)]',
    ring: 'ring-2 ring-[var(--mp-accent)]/80',
    label: 'FOUR',
  },
  SIX: {
    bg: 'bg-[var(--mp-six-soft)]',
    text: 'text-[var(--mp-six)]',
    ring: 'ring-2 ring-[var(--mp-six)]/80',
    label: 'SIX',
  },
  WICKET: {
    bg: 'bg-[var(--mp-danger-soft)]',
    text: 'text-[var(--mp-danger)]',
    ring: 'ring-2 ring-[var(--mp-danger)]/80',
    label: 'WICKET',
  },
  FIFTY: {
    bg: 'bg-[var(--mp-accent-soft)]',
    text: 'text-[var(--mp-accent)]',
    ring: 'ring-2 ring-[var(--mp-accent)]/80',
    label: 'FIFTY',
  },
  HUNDRED: {
    bg: 'bg-[var(--mp-accent-soft)]',
    text: 'text-[var(--mp-accent)]',
    ring: 'ring-2 ring-[var(--mp-accent)]/80',
    label: 'CENTURY',
  },
  MATCH_END: {
    bg: 'bg-[var(--mp-accent-soft)]',
    text: 'text-[var(--mp-accent)]',
    ring: 'ring-2 ring-[var(--mp-accent)]/80',
    label: 'FINAL',
  },
  CORRECTION: {
    bg: 'bg-[var(--mp-info-soft)]',
    text: 'text-[var(--mp-info)]',
    ring: 'ring-2 ring-[var(--mp-info)]/80',
    label: 'CORRECTED',
  },
};

export function PublicMatchView({
  match,
  compact = false,
  onShare,
  onExpandFull,
}: PublicMatchViewProps) {
  const [tab, setTab] = useState<ViewerTab>('live');
  const [selectedInningsTab, setSelectedInningsTab] = useState<1 | 2>(
    match.innings[match.currentInningsIndex]?.number ?? 1
  );
  const [activeCelebration, setActiveCelebration] = useState<{
    id: string;
    kind: Exclude<CelebrationKind, 'NONE'>;
    headline: string;
  } | null>(null);

  const lastAnimatedRef = useRef<string | null>(match.latestEvent?.id ?? null);

  useEffect(() => {
    const activeNum = match.innings[match.currentInningsIndex]?.number ?? 1;
    setSelectedInningsTab(activeNum);
  }, [match.id, match.currentInningsIndex]);

  // Trigger non-blocking celebration only for newly arrived events (never replays on initial load)
  useEffect(() => {
    const evt = match.latestEvent;
    if (!evt || evt.id === lastAnimatedRef.current) return;
    lastAnimatedRef.current = evt.id;

    if (evt.celebration !== 'NONE') {
      setActiveCelebration({
        id: evt.id,
        kind: evt.celebration,
        headline: evt.headline,
      });
      const duration =
        evt.celebration === 'FIFTY' || evt.celebration === 'HUNDRED' || evt.celebration === 'MATCH_END'
          ? 3200
          : evt.celebration === 'CORRECTION'
            ? 2400
            : 2600;
      const timer = window.setTimeout(() => {
        setActiveCelebration((curr) => (curr?.id === evt.id ? null : curr));
      }, duration);
      return () => window.clearTimeout(timer);
    }
  }, [match.latestEvent]);

  const activeInnings = match.innings[match.currentInningsIndex];
  const liveProj = activeInnings ? projectInnings(match, activeInnings.number) : null;
  const firstInningsProj = projectInnings(match, 1);
  const secondInningsProj = projectInnings(match, 2);
  const inspectedProj = projectInnings(match, selectedInningsTab) ?? liveProj;
  if (!liveProj) return null;

  const celebrationMeta = activeCelebration ? CELEBRATION_STYLES[activeCelebration.kind] : null;
  const maxBalls = match.rules.oversPerInnings * match.rules.ballsPerOver;
  const chaseProgress =
    liveProj.target && liveProj.target > 0
      ? Math.min(100, Math.round((liveProj.runs / liveProj.target) * 100))
      : 0;

  return (
    <div
      className={`mp-marble-card rounded-3xl border border-[var(--mp-border)] overflow-hidden transition-shadow ${
        celebrationMeta ? celebrationMeta.ring : ''
      }`}
    >
      {/* Top public bar */}
      <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3 border-b border-[var(--mp-border)]">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-[var(--mp-text-secondary)]">
            <span className="font-semibold text-[var(--mp-text-primary)] truncate">
              {compact ? match.matchLabel : match.tournamentName ?? 'Quick Match'}
            </span>
            {!compact && (
              <>
                <span aria-hidden="true">·</span>
                <span className="shrink-0">{match.matchLabel}</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span
              className={`shrink-0 font-semibold ${
                match.status === 'LIVE'
                  ? 'text-[var(--mp-accent)]'
                  : match.status === 'COMPLETED'
                    ? 'text-[var(--mp-text-primary)]'
                    : 'text-[var(--mp-text-secondary)]'
              }`}
            >
              {match.status === 'LIVE'
                ? 'Live'
                : match.status === 'INNINGS_BREAK'
                  ? 'Innings Break'
                  : match.status === 'COMPLETED'
                    ? 'Final'
                    : 'Upcoming'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {compact && onExpandFull && (
            <button
              type="button"
              onClick={onExpandFull}
              aria-label="Open full public match page"
              className="min-h-[36px] px-2.5 py-1.5 rounded-lg text-xs font-medium text-[var(--mp-text-secondary)] hover:text-[var(--mp-text-primary)] hover:bg-[var(--mp-surface-alt)] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <span>Full View</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onShare}
            className="min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold bg-[var(--mp-surface-alt)] text-[var(--mp-text-primary)] hover:bg-[var(--mp-border)]/70 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>Share</span>
          </button>
        </div>
      </div>

      {/* Turf Scoreboard Hero */}
      <div className="mp-turf-hero mp-scoreboard-hero relative px-5 pt-5 pb-4 text-[var(--mp-on-score-hero)]">
        {/* Non-blocking celebration ribbon */}
        <AnimatePresence>
          {activeCelebration && celebrationMeta && (
            <motion.div
              key={activeCelebration.id}
              initial={{ opacity: 0, y: -10, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.96 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              role="status"
              aria-live="polite"
              className={`mb-3 inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-bold tracking-wide shadow-sm ${celebrationMeta.bg} ${celebrationMeta.text}`}
            >
              <span>{celebrationMeta.label}</span>
              <span aria-hidden="true">·</span>
              <span className="font-medium opacity-95">{activeCelebration.headline}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Teams comparison row */}
        <div className="grid grid-cols-2 gap-4 items-end">
          <div>
            <p className="text-xs font-medium text-[var(--mp-on-score-hero-muted)]">
              {liveProj.battingTeam.name}
            </p>
            <div className="flex items-baseline gap-2.5 mt-1">
              <AnimatedScoreNumber
                value={`${liveProj.runs}/${liveProj.wickets}`}
                className={`font-display font-bold tracking-tight leading-none ${
                  compact ? 'text-4xl' : 'text-5xl'
                }`}
              />
              <span className="font-mono-num text-sm text-[var(--mp-on-score-hero-muted)]">
                ({liveProj.oversDisplay}/{match.rules.oversPerInnings})
              </span>
            </div>
          </div>

          <div className="text-right">
            <p className="text-xs font-medium text-[var(--mp-on-score-hero-muted)]">
              {liveProj.bowlingTeam.name}
            </p>
            {liveProj.number === 2 && firstInningsProj ? (
              <p className="font-display font-semibold text-xl mt-1 tabular-nums text-[var(--mp-on-score-hero)]/90">
                {firstInningsProj.runs}/{firstInningsProj.wickets}{' '}
                <span className="font-mono-num text-xs text-[var(--mp-on-score-hero-muted)]">
                  ({firstInningsProj.oversDisplay})
                </span>
              </p>
            ) : (
              <p className="text-sm text-[var(--mp-on-score-hero-muted)] mt-1.5">Yet to bat</p>
            )}
          </div>
        </div>

        {/* Chase Equation or Run Rate Line */}
        <div className="mt-4 pt-3 border-t border-white/10">
          {match.status === 'COMPLETED' && match.resultSummary ? (
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-[var(--mp-bronze)]">
                <Trophy className="w-4 h-4 shrink-0" />
                <span>{match.resultSummary}</span>
              </div>
              <div className="pl-6"><PlayerOfMatchImpact match={match} /></div>
            </div>
          ) : liveProj.target !== undefined ? (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[var(--mp-on-score-hero)]">
                  {liveProj.battingTeam.shortName} need {liveProj.runsNeeded} runs in{' '}
                  {liveProj.ballsRemaining} balls
                </span>
                <span className="font-mono-num text-[var(--mp-on-score-hero-muted)]">
                  CRR {liveProj.crr.toFixed(2)} · RRR {(liveProj.requiredRunRate ?? 0).toFixed(2)}
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-white/15 overflow-hidden">
                <motion.div
                  className="h-full rounded-full bg-[var(--mp-accent)]"
                  initial={false}
                  animate={{ width: `${chaseProgress}%` }}
                  transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                />
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--mp-on-score-hero-muted)]">
              <span className="font-mono-num">
                CRR {liveProj.crr.toFixed(2)} · Partnership {liveProj.partnershipRuns} (
                {liveProj.partnershipBalls})
              </span>
              <span className="font-mono-num">
                {Math.max(0, maxBalls - liveProj.legalBalls)} balls left
              </span>
            </div>
          )}

          {/* Current over chips strip */}
          <div className="mt-3 flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
            <span className="text-[11px] font-medium text-[var(--mp-on-score-hero-muted)] shrink-0">
              This over
            </span>
            {liveProj.currentOverBalls.length === 0 ? (
              <span className="text-xs text-[var(--mp-on-score-hero-muted)]/80">
                Awaiting first ball
              </span>
            ) : (
              liveProj.currentOverBalls.map((ball) => (
                <BallChip key={ball.eventId} ball={ball} size="sm" onHero />
              ))
            )}
          </div>
        </div>
      </div>

      {/* Viewer Navigation Tabs */}
      <div
        role="tablist"
        aria-label="Public match sections"
        className="flex items-center border-b border-[var(--mp-border)] px-3 sm:px-5 bg-[var(--mp-surface)]"
      >
        {(
          [
            { id: 'live', label: 'Live' },
            { id: 'scorecard', label: 'Scorecard' },
            { id: 'overs', label: 'Overs' },
            { id: 'info', label: 'Info' },
          ] as { id: ViewerTab; label: string }[]
        ).map((item) => {
          const isActive = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setTab(item.id)}
              className={`relative min-h-[44px] px-3.5 text-sm font-medium transition-colors whitespace-nowrap ${
                isActive
                  ? 'text-[var(--mp-accent)] font-semibold'
                  : 'text-[var(--mp-text-secondary)] hover:text-[var(--mp-text-primary)]'
              }`}
            >
              {item.label}
              {isActive && (
                <motion.span
                  layoutId={compact ? 'compactViewerTabLine' : 'fullViewerTabLine'}
                  transition={{ type: 'spring', stiffness: 500, damping: 36 }}
                  className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-[var(--mp-accent)]"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div className="p-4 sm:p-5">
        {tab === 'live' && (
          <div className="space-y-5">
            {/* Active batters & bowler summary */}
            {liveProj.partialData && match.mode === 'QUICK' ? (
              <div className="rounded-xl bg-[var(--mp-surface-alt)] px-4 py-3 text-xs text-[var(--mp-text-secondary)]">
                Quick-score mode active — team total and overs are live; individual player figures are hidden until players are assigned.
              </div>
            ) : (
              <div className="space-y-3">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-[11px] font-semibold text-[var(--mp-text-secondary)] border-b border-[var(--mp-border)]">
                        <th className="py-2 text-left font-semibold">Batter</th>
                        <th className="py-2 text-right font-semibold">R</th>
                        <th className="py-2 text-right font-semibold">B</th>
                        <th className="py-2 text-right font-semibold">4s</th>
                        <th className="py-2 text-right font-semibold">6s</th>
                        <th className="py-2 text-right font-semibold">SR</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--mp-border)]/60">
                      {[liveProj.striker, liveProj.nonStriker]
                        .filter(Boolean)
                        .map((batter) => (
                          <tr key={batter!.playerId}>
                            <td className="py-2.5 pr-2 font-medium text-[var(--mp-text-primary)]">
                              {batter!.shortName}
                              {batter!.isStriker && (
                                <span
                                  className="ml-1 text-[var(--mp-accent)] font-bold"
                                  aria-label="on strike"
                                >
                                  *
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 text-right font-mono-num font-bold text-[var(--mp-text-primary)]">
                              {batter!.runs}
                            </td>
                            <td className="py-2.5 text-right font-mono-num text-[var(--mp-text-secondary)]">
                              {batter!.balls}
                            </td>
                            <td className="py-2.5 text-right font-mono-num text-[var(--mp-text-secondary)]">
                              {batter!.fours}
                            </td>
                            <td className="py-2.5 text-right font-mono-num text-[var(--mp-text-secondary)]">
                              {batter!.sixes}
                            </td>
                            <td className="py-2.5 text-right font-mono-num text-[var(--mp-text-secondary)]">
                              {batter!.strikeRate.toFixed(1)}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>

                {liveProj.currentBowler && (
                  <div className="flex items-center justify-between pt-2 border-t border-[var(--mp-border)] text-xs">
                    <span className="text-[var(--mp-text-secondary)]">
                      Bowler:{' '}
                      <strong className="text-[var(--mp-text-primary)] font-semibold">
                        {liveProj.currentBowler.shortName}
                      </strong>
                    </span>
                    <span className="font-mono-num text-[var(--mp-text-primary)]">
                      {liveProj.currentBowler.oversDisplay}–{liveProj.currentBowler.maidens}–
                      {liveProj.currentBowler.runsConceded}–{liveProj.currentBowler.wickets}{' '}
                      <span className="text-[var(--mp-text-secondary)]">
                        (Econ {liveProj.currentBowler.economy.toFixed(1)})
                      </span>
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Ball-by-ball commentary stream */}
            <div>
              <div className="flex items-center justify-between mb-2.5">
                <h3 className="text-xs font-semibold text-[var(--mp-text-secondary)]">
                  Recent deliveries
                </h3>
                <span className="text-xs text-[var(--mp-text-secondary)] font-mono-num">
                  Updated live
                </span>
              </div>

              {liveProj.recentBalls.length === 0 ? (
                <p className="text-sm text-[var(--mp-text-secondary)] py-6 text-center">
                  No deliveries recorded yet. Updates will stream here automatically.
                </p>
              ) : (
                <ul className="divide-y divide-[var(--mp-border)]/70">
                  {liveProj.recentBalls.slice(0, compact ? 6 : 12).map((ball) => (
                    <motion.li
                      key={ball.eventId}
                      initial={{ opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.18 }}
                      className="py-2.5 flex items-center gap-3"
                    >
                      <span className="w-9 text-xs font-mono-num text-[var(--mp-text-secondary)] shrink-0">
                        {ball.overBallLabel}
                      </span>
                      <BallChip ball={ball} size="sm" animateEntrance={false} />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm text-[var(--mp-text-primary)] truncate">
                          {ball.commentary}
                        </p>
                        {ball.isEdited && (
                          <p className="text-[11px] text-[var(--mp-info)] font-medium">
                            Corrected by admin
                          </p>
                        )}
                      </div>
                    </motion.li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        {tab === 'scorecard' && inspectedProj && (
          <div className="space-y-5">
            {secondInningsProj && (
              <div className="inline-flex p-1 rounded-xl bg-[var(--mp-surface-alt)] gap-1">
                {([1, 2] as const).map((innNum) => {
                  const p = innNum === 1 ? firstInningsProj : secondInningsProj;
                  if (!p) return null;
                  return (
                    <button
                      key={innNum}
                      type="button"
                      onClick={() => setSelectedInningsTab(innNum)}
                      className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                        selectedInningsTab === innNum
                          ? 'bg-[var(--mp-surface)] text-[var(--mp-text-primary)] shadow-xs'
                          : 'text-[var(--mp-text-secondary)] hover:text-[var(--mp-text-primary)]'
                      }`}
                    >
                      {p.battingTeam.shortName} {p.runs}/{p.wickets}
                    </button>
                  );
                })}
              </div>
            )}

            {inspectedProj.partialData && (
              <p className="text-xs text-[var(--mp-warning)] bg-[var(--mp-warning-soft)] px-3.5 py-2.5 rounded-xl">
                Partial player statistics — manual adjustments or quick-score entries were applied to this innings.
              </p>
            )}

            {/* Batting Card */}
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-[11px] font-semibold text-[var(--mp-text-secondary)] border-b border-[var(--mp-border)]">
                    <th className="py-2 text-left">Batting</th>
                    <th className="py-2 text-right">R</th>
                    <th className="py-2 text-right">B</th>
                    <th className="py-2 text-right">4s</th>
                    <th className="py-2 text-right">6s</th>
                    <th className="py-2 text-right">SR</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--mp-border)]/60">
                  {inspectedProj.batters
                    .filter((b) => b.didBat)
                    .map((b) => (
                      <tr key={b.playerId}>
                        <td className="py-2.5 pr-3">
                          <div className="font-medium text-[var(--mp-text-primary)]">
                            {b.name}
                            {b.isStriker && <span className="ml-1 text-[var(--mp-accent)]">*</span>}
                          </div>
                          <div className="text-xs text-[var(--mp-text-secondary)]">
                            {b.isOut ? b.dismissalText : 'not out'}
                          </div>
                        </td>
                        <td className="py-2.5 text-right font-mono-num font-bold text-[var(--mp-text-primary)]">
                          {b.runs}
                        </td>
                        <td className="py-2.5 text-right font-mono-num text-[var(--mp-text-secondary)]">
                          {b.balls}
                        </td>
                        <td className="py-2.5 text-right font-mono-num text-[var(--mp-text-secondary)]">
                          {b.fours}
                        </td>
                        <td className="py-2.5 text-right font-mono-num text-[var(--mp-text-secondary)]">
                          {b.sixes}
                        </td>
                        <td className="py-2.5 text-right font-mono-num text-[var(--mp-text-secondary)]">
                          {b.strikeRate.toFixed(1)}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>

            {/* Extras & Total */}
            <div className="flex flex-wrap items-center justify-between gap-2 py-2.5 border-y border-[var(--mp-border)] text-xs">
              <span className="text-[var(--mp-text-secondary)]">
                Extras:{' '}
                <strong className="font-mono-num text-[var(--mp-text-primary)]">
                  {inspectedProj.extrasTotal}
                </strong>{' '}
                (wd {inspectedProj.extrasBreakdown.wide}, nb {inspectedProj.extrasBreakdown.noBall},
                b {inspectedProj.extrasBreakdown.bye}, lb {inspectedProj.extrasBreakdown.legBye})
              </span>
              <span className="font-mono-num font-bold text-[var(--mp-text-primary)]">
                Total {inspectedProj.runs}/{inspectedProj.wickets} ({inspectedProj.oversDisplay} ov)
              </span>
            </div>

            {/* Bowling Card */}
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-[11px] font-semibold text-[var(--mp-text-secondary)] border-b border-[var(--mp-border)]">
                    <th className="py-2 text-left">Bowling</th>
                    <th className="py-2 text-right">O</th>
                    <th className="py-2 text-right">M</th>
                    <th className="py-2 text-right">R</th>
                    <th className="py-2 text-right">W</th>
                    <th className="py-2 text-right">Econ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--mp-border)]/60">
                  {inspectedProj.bowlers
                    .filter((bw) => bw.legalBalls > 0 || bw.runsConceded > 0 || bw.isCurrent)
                    .map((bw) => (
                      <tr key={bw.playerId}>
                        <td className="py-2.5 pr-3 font-medium text-[var(--mp-text-primary)]">
                          {bw.name}
                        </td>
                        <td className="py-2.5 text-right font-mono-num text-[var(--mp-text-secondary)]">
                          {bw.oversDisplay}
                        </td>
                        <td className="py-2.5 text-right font-mono-num text-[var(--mp-text-secondary)]">
                          {bw.maidens}
                        </td>
                        <td className="py-2.5 text-right font-mono-num text-[var(--mp-text-secondary)]">
                          {bw.runsConceded}
                        </td>
                        <td className="py-2.5 text-right font-mono-num font-bold text-[var(--mp-text-primary)]">
                          {bw.wickets}
                        </td>
                        <td className="py-2.5 text-right font-mono-num text-[var(--mp-text-secondary)]">
                          {bw.economy.toFixed(2)}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>

            {/* Fall of wickets */}
            {inspectedProj.fallOfWickets.length > 0 && (
              <div>
                <h4 className="text-xs font-semibold text-[var(--mp-text-secondary)] mb-2">
                  Fall of wickets
                </h4>
                <p className="text-xs text-[var(--mp-text-primary)] leading-relaxed font-mono-num">
                  {inspectedProj.fallOfWickets
                    .map((f) => `${f.runs}-${f.wicketNumber} (${f.batterName}, ${f.oversDisplay} ov)`)
                    .join('  ·  ')}
                </p>
              </div>
            )}
          </div>
        )}

        {tab === 'overs' && (
          <div className="space-y-3">
            {liveProj.overs.length === 0 ? (
              <p className="text-sm text-[var(--mp-text-secondary)] py-6 text-center">
                Over-by-over history appears once the first delivery is bowled.
              </p>
            ) : (
              liveProj.overs.map((ov) => (
                <div
                  key={ov.overNumber}
                  className="py-3 border-b border-[var(--mp-border)]/70 last:border-b-0 space-y-2"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[var(--mp-text-primary)]">
                      Over {ov.overNumber} · {ov.bowlerName}
                    </span>
                    <span className="font-mono-num text-[var(--mp-text-secondary)]">
                      {ov.runsInOver} run{ov.runsInOver !== 1 ? 's' : ''}
                      {ov.wicketsInOver > 0
                        ? ` · ${ov.wicketsInOver} wkt${ov.wicketsInOver > 1 ? 's' : ''}`
                        : ''}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {ov.balls.map((ball) => (
                      <BallChip key={ball.eventId} ball={ball} size="sm" animateEntrance={false} />
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'info' && (
          <dl className="divide-y divide-[var(--mp-border)]/70 text-sm">
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-[var(--mp-text-secondary)]">Venue</dt>
              <dd className="font-medium text-[var(--mp-text-primary)] text-right">{match.venue}</dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-[var(--mp-text-secondary)]">Format</dt>
              <dd className="font-medium text-[var(--mp-text-primary)] text-right">
                {match.rules.label}
              </dd>
            </div>
            {match.tossSummary && (
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-[var(--mp-text-secondary)]">Toss</dt>
                <dd className="font-medium text-[var(--mp-text-primary)] text-right">
                  {match.tossSummary}
                </dd>
              </div>
            )}
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-[var(--mp-text-secondary)]">Free hit on no-ball</dt>
              <dd className="font-medium text-[var(--mp-text-primary)] text-right">
                {match.rules.freeHitOnNoBall ? 'Enabled' : 'Disabled'}
              </dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-[var(--mp-text-secondary)]">Public live link</dt>
              <dd className="font-mono-num text-xs text-[var(--mp-accent)] text-right truncate">
                {publicMatchUrl(match.publicId)}
              </dd>
            </div>
          </dl>
        )}
      </div>
    </div>
  );
}
