import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeftRight,
  Check,
  History,
  Play,
  RotateCcw,
  Share2,
  SlidersHorizontal,
  Trophy,
  Undo2,
} from 'lucide-react';
import { getActiveProjection } from '../domain/cricketEngine';
import type { DeliveryInput, MatchRecord } from '../domain/types';
import { publicMatchPath } from '../lib/publicLink';
import { AnimatedScoreNumber } from './AnimatedScoreNumber';
import { BallChip } from './BallChip';
import { ExtrasSheet, type ExtrasMode } from './ExtrasSheet';
import { PublicMatchView } from './PublicMatchView';
import { WicketSheet } from './WicketSheet';
import { PlayerOfMatchImpact } from './PlayerOfMatchImpact';

interface ScorerWorkspaceProps {
  match: MatchRecord;
  allMatches: MatchRecord[];
  onSelectMatch: (matchId: string) => void;
  onRecordDelivery: (delivery: DeliveryInput) => void;
  onUndo: () => void;
  onSwapStrike: () => void;
  onChangeBowler: (bowlerId: string) => void;
  onSelectOpeningBatters: (strikerId: string, nonStrikerId: string) => void;
  onStartSecondInnings: (openingPlayers: { strikerId: string; nonStrikerId: string; bowlerId: string }) => void;
  onEndMatch: () => void;
  onSelectPlayerOfMatch: (playerId: string) => void;
  onOpenShare: () => void;
  onOpenAdmin: (initialEventId?: string, initialTab?: 'balls' | 'manual' | 'audit') => void;
  onExpandPublicView: () => void;
}

const ZERO_EXTRAS = { wide: 0, noBall: 0, bye: 0, legBye: 0, penalty: 0 };

export function ScorerWorkspace({
  match,
  allMatches,
  onSelectMatch,
  onRecordDelivery,
  onUndo,
  onSwapStrike,
  onChangeBowler,
  onSelectOpeningBatters,
  onStartSecondInnings,
  onEndMatch,
  onSelectPlayerOfMatch,
  onOpenShare,
  onOpenAdmin,
  onExpandPublicView,
}: ScorerWorkspaceProps) {
  const [wicketOpen, setWicketOpen] = useState(false);
  const [extrasState, setExtrasState] = useState<{ open: boolean; mode: ExtrasMode }>({
    open: false,
    mode: 'BYE',
  });
  const [lastTapFeedback, setLastTapFeedback] = useState<string | null>(null);
  const [activeCelebration, setActiveCelebration] = useState<{ id: string; kind: 'FOUR' | 'SIX' | 'WICKET' } | null>(null);
  const [secondInningsOpeners, setSecondInningsOpeners] = useState({ strikerId: '', nonStrikerId: '', bowlerId: '' });
  const lastCelebrationId = useRef<string | null>(match.latestEvent?.id ?? null);

  useEffect(() => {
    if (match.status !== 'INNINGS_BREAK' || match.innings.length !== 1) return;
    const firstInnings = match.innings[0];
    const battingSecond = [match.teamA, match.teamB].find((team) => team.id === firstInnings.bowlingTeamId);
    const bowlingSecond = [match.teamA, match.teamB].find((team) => team.id === firstInnings.battingTeamId);
    if (!battingSecond || !bowlingSecond) return;
    setSecondInningsOpeners({
      strikerId: battingSecond.players[0]?.id ?? '',
      nonStrikerId: battingSecond.players[1]?.id ?? '',
      bowlerId: bowlingSecond.players[bowlingSecond.players.length - 1]?.id ?? bowlingSecond.players[0]?.id ?? '',
    });
  }, [match.id, match.status, match.innings.length]);

  useEffect(() => {
    const event = match.latestEvent;
    if (!event || event.id === lastCelebrationId.current) return;
    lastCelebrationId.current = event.id;
    if (event.celebration !== 'FOUR' && event.celebration !== 'SIX' && event.celebration !== 'WICKET') return;
    setActiveCelebration({ id: event.id, kind: event.celebration });
    const timeout = window.setTimeout(() => setActiveCelebration((current) => current?.id === event.id ? null : current), 1450);
    return () => window.clearTimeout(timeout);
  }, [match.latestEvent]);

  const proj = getActiveProjection(match);
  if (!proj) return null;

  const isScoringDisabled = match.status === 'COMPLETED' || match.status === 'INNINGS_BREAK';
  const isBallEntryDisabled = isScoringDisabled || proj.awaitingBowlerChange;
  const nextOverBowlers = proj.availableBowlers.filter((bowler) => !proj.awaitingBowlerChange || bowler.id !== proj.currentBowler?.playerId);
  const maxBalls = match.rules.oversPerInnings * match.rules.ballsPerOver;
  const activeEventsCount = match.events.filter(
    (e) => e.inningsNumber === proj.number && !e.isVoided
  ).length;

  const triggerRun = (runs: number) => {
    if (isBallEntryDisabled) return;
    onRecordDelivery({
      batRuns: runs,
      extras: { ...ZERO_EXTRAS },
      completedRuns: runs,
      boundary: runs === 4 ? 'FOUR' : runs === 6 ? 'SIX' : 'NONE',
      dismissal: null,
    });
    setLastTapFeedback(runs === 4 ? 'FOUR recorded' : runs === 6 ? 'SIX recorded' : `+${runs} recorded`);
  };

  const triggerQuickWide = () => {
    if (isBallEntryDisabled) return;
    onRecordDelivery({
      batRuns: 0,
      extras: { ...ZERO_EXTRAS, wide: 1 },
      completedRuns: 0,
      boundary: 'NONE',
      dismissal: null,
    });
    setLastTapFeedback('Wide +1 recorded');
  };

  const triggerQuickNoBall = () => {
    if (isBallEntryDisabled) return;
    onRecordDelivery({
      batRuns: 0,
      extras: { ...ZERO_EXTRAS, noBall: 1 },
      completedRuns: 0,
      boundary: 'NONE',
      dismissal: null,
    });
    setLastTapFeedback('No-ball +1 · Free hit next');
  };

  const scoreableMatches = allMatches.filter(
    (m) => m.status === 'LIVE' || m.status === 'INNINGS_BREAK' || m.status === 'SCHEDULED' || m.id === match.id
  );

  return (
    <div className="space-y-6">
      {/* Match Switcher Strip */}
      {scoreableMatches.length > 1 && (
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
            {scoreableMatches.map((m) => {
              const active = m.id === match.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onSelectMatch(m.id)}
                  className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[var(--mp-accent)] text-[var(--mp-on-accent)] border-transparent'
                      : 'bg-[var(--mp-surface)] text-[var(--mp-text-secondary)] border-[var(--mp-border)] hover:text-[var(--mp-text-primary)]'
                  }`}
                >
                  {m.teamA.shortName} vs {m.teamB.shortName}
                  {m.status === 'LIVE' ? ' · Live' : m.status === 'COMPLETED' ? ' · Final' : ''}
                </button>
              );
            })}
          </div>
          <p className="text-xs text-[var(--mp-text-secondary)] hidden sm:block">
            Tap any keypad button to see instant spectator sync on the right
          </p>
        </div>
      )}

      {/* Main 2-Column Authoritative Layout: Left Scorer Console, Right Live Public Mirror */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT: Scorer Console */}
        <section
          aria-label="Live match scorer console"
          className="mp-marble-card lg:col-span-7 rounded-3xl border border-[var(--mp-border)] overflow-hidden"
        >
          {/* Scorer Header */}
          <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-b border-[var(--mp-border)]">
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold tracking-tight text-[var(--mp-text-primary)] truncate">
                {match.teamA.name} vs {match.teamB.name}
              </h1>
              <p className="text-xs text-[var(--mp-text-secondary)] truncate">
                {match.matchLabel} · {match.venue} · {proj.number === 1 ? '1st Innings' : '2nd Innings'}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onOpenAdmin(undefined, 'balls')}
                aria-label="Open admin corrections"
                className="min-h-[40px] px-3 py-2 rounded-xl text-xs font-semibold border border-[var(--mp-border)] bg-[var(--mp-surface)] text-[var(--mp-text-primary)] hover:bg-[var(--mp-surface-alt)] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Admin</span>
              </button>
              <button
                type="button"
                onClick={onOpenShare}
                className="mp-primary-action min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-extrabold text-[var(--mp-on-accent)] inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Share Live</span>
              </button>
            </div>
          </div>

          {/* Scoreboard Hero */}
          <div className="mp-turf-hero mp-scoreboard-hero relative overflow-hidden px-5 py-5 text-[var(--mp-on-score-hero)]">
            <AnimatePresence>
              {activeCelebration && (
                <motion.div key={activeCelebration.id} initial={{ opacity: 0, scale: 0.55, rotate: -9, y: 14 }} animate={{ opacity: 1, scale: 1, rotate: 0, y: 0 }} exit={{ opacity: 0, scale: 1.18, y: -22 }} transition={{ type: 'spring', stiffness: 320, damping: 18 }}
                  aria-live="polite" className={`pointer-events-none absolute right-5 top-4 z-10 rounded-2xl px-4 py-2 font-display text-2xl font-black tracking-widest text-white shadow-xl ${activeCelebration.kind === 'FOUR' ? 'bg-[var(--mp-accent)]' : activeCelebration.kind === 'SIX' ? 'bg-[var(--mp-six)]' : 'bg-[var(--mp-danger)]'}`}>
                  {activeCelebration.kind === 'WICKET' ? 'WICKET!' : `${activeCelebration.kind === 'FOUR' ? '4' : '6'}!`}
                </motion.div>
              )}
            </AnimatePresence>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <p className="text-xs font-medium text-[var(--mp-on-score-hero-muted)]">
                    {proj.battingTeam.name} batting
                    {proj.isFreeHit ? ' · FREE HIT ACTIVE' : ''}
                  </p>
                  <AnimatePresence mode="popLayout">
                    {lastTapFeedback && (
                      <motion.span
                        key={`${match.version}_${lastTapFeedback}`}
                        initial={{ opacity: 0, x: -6, scale: 0.94 }}
                        animate={{ opacity: 1, x: 0, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.94 }}
                        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                        className="text-[11px] font-semibold text-[var(--mp-bronze)]"
                      >
                        · {lastTapFeedback}
                      </motion.span>
                    )}
                  </AnimatePresence>
                </div>
                <div className="flex items-baseline gap-3 mt-1">
                  <AnimatedScoreNumber
                    value={`${proj.runs}/${proj.wickets}`}
                    className="font-display text-5xl sm:text-6xl font-bold tracking-tight leading-none"
                  />
                  <span className="font-mono-num text-base sm:text-lg text-[var(--mp-on-score-hero-muted)]">
                    {proj.oversDisplay} / {match.rules.oversPerInnings} ov
                  </span>
                </div>
              </div>

              <div className="text-left sm:text-right space-y-1">
                {proj.target !== undefined ? (
                  <>
                    <p className="text-sm font-semibold text-[var(--mp-bronze)] tabular-nums">
                      Need {proj.runsNeeded} off {proj.ballsRemaining} balls
                    </p>
                    <p className="font-mono-num text-xs text-[var(--mp-on-score-hero-muted)]">
                      Target {proj.target} · CRR {proj.crr.toFixed(2)} · RRR{' '}
                      {(proj.requiredRunRate ?? 0).toFixed(2)}
                    </p>
                  </>
                ) : (
                  <>
                    <p className="font-mono-num text-sm font-semibold text-[var(--mp-on-score-hero)]">
                      CRR {proj.crr.toFixed(2)}
                    </p>
                    <p className="font-mono-num text-xs text-[var(--mp-on-score-hero-muted)]">
                      {Math.max(0, maxBalls - proj.legalBalls)} balls remaining
                    </p>
                  </>
                )}
              </div>
            </div>

            {/* Status action banners (Innings Break / Completed / Over Complete) */}
            {match.status === 'INNINGS_BREAK' && (
              <div className="mt-4 pt-3.5 border-t border-white/15 space-y-3">
                <p className="text-sm font-medium text-[var(--mp-on-score-hero)]">
                  1st innings complete — Target for {proj.bowlingTeam.name} is{' '}
                  <strong className="font-mono-num">{proj.runs + 1}</strong>
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <label className="text-xs font-semibold text-[var(--mp-on-score-hero-muted)]">
                    Opening striker
                    <select aria-label="Second innings opening striker" value={secondInningsOpeners.strikerId}
                      onChange={(event) => setSecondInningsOpeners((current) => ({ ...current, strikerId: event.target.value }))}
                      className="mt-1.5 w-full min-h-[52px] rounded-lg border border-white/20 bg-[var(--mp-score-hero-elevated)] px-3 text-base text-white">
                      {proj.bowlingTeam.players.map((player) => <option key={player.id} value={player.id} disabled={player.id === secondInningsOpeners.nonStrikerId}>{player.name}</option>)}
                    </select>
                  </label>
                  <label className="text-xs font-semibold text-[var(--mp-on-score-hero-muted)]">
                    Opening non-striker
                    <select aria-label="Second innings opening non-striker" value={secondInningsOpeners.nonStrikerId}
                      onChange={(event) => setSecondInningsOpeners((current) => ({ ...current, nonStrikerId: event.target.value }))}
                      className="mt-1.5 w-full min-h-[52px] rounded-lg border border-white/20 bg-[var(--mp-score-hero-elevated)] px-3 text-base text-white">
                      {proj.bowlingTeam.players.map((player) => <option key={player.id} value={player.id} disabled={player.id === secondInningsOpeners.strikerId}>{player.name}</option>)}
                    </select>
                  </label>
                  <label className="text-xs font-semibold text-[var(--mp-on-score-hero-muted)]">
                    Opening bowler
                    <select aria-label="Second innings opening bowler" value={secondInningsOpeners.bowlerId}
                      onChange={(event) => setSecondInningsOpeners((current) => ({ ...current, bowlerId: event.target.value }))}
                      className="mt-1.5 w-full min-h-[52px] rounded-lg border border-white/20 bg-[var(--mp-score-hero-elevated)] px-3 text-base text-white">
                      {proj.battingTeam.players.map((player) => <option key={player.id} value={player.id}>{player.name}</option>)}
                    </select>
                  </label>
                </div>
                <div className="flex justify-end">
                  <button type="button"
                    disabled={!secondInningsOpeners.strikerId || !secondInningsOpeners.nonStrikerId || secondInningsOpeners.strikerId === secondInningsOpeners.nonStrikerId || !secondInningsOpeners.bowlerId}
                    onClick={() => onStartSecondInnings(secondInningsOpeners)}
                    className="min-h-[42px] px-4 py-2 rounded-xl text-xs font-bold bg-[var(--mp-accent)] text-[var(--mp-on-accent)] hover:brightness-105 disabled:opacity-45 inline-flex items-center gap-1.5 transition-all">
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Start 2nd Innings</span>
                  </button>
                </div>
              </div>
            )}

            {match.status === 'COMPLETED' && match.resultSummary && (
              <div className="mt-4 pt-3.5 border-t border-white/15 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-[var(--mp-bronze)]">
                  <Trophy className="w-4 h-4" />
                  <span>{match.resultSummary}</span>
                </div>
                <button
                  type="button"
                  onClick={onUndo}
                  className="min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold bg-white/10 text-white hover:bg-white/20 inline-flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Undo Final Ball</span>
                </button>
              </div>
            )}

            {match.status !== 'COMPLETED' && match.status !== 'ABANDONED' && (
              <div className="mt-4 pt-3 border-t border-white/15 flex justify-end">
                <button
                  type="button"
                  onClick={onEndMatch}
                  className="min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold bg-white/10 text-white hover:bg-white/20"
                >
                  End Match
                </button>
              </div>
            )}

            {match.status === 'COMPLETED' && (
              <div className="mt-4 pt-3 border-t border-white/15 flex flex-wrap items-center gap-3">
                <label htmlFor="player-of-match" className="text-xs font-semibold text-[var(--mp-on-score-hero-muted)]">
                  Player of the Match
                </label>
                <select
                  id="player-of-match"
                  value={match.playerOfMatchId ?? ''}
                  onChange={(event) => onSelectPlayerOfMatch(event.target.value)}
                  className="w-full sm:w-auto min-h-[52px] sm:min-h-[44px] sm:min-w-[220px] rounded-lg border border-white/20 bg-[var(--mp-score-hero-elevated)] px-3 text-base sm:text-sm text-white"
                >
                  <option value="">Select a player</option>
                  {[match.teamA, match.teamB].flatMap((team) => team.players.map((player) => (
                    <option key={player.id} value={player.id}>{player.name} · {team.shortName}</option>
                  )))}
                </select>
                {match.playerOfMatchId && <PlayerOfMatchImpact match={match} />}
              </div>
            )}
          </div>

          {/* Active Batters & Bowler Strip */}
          <div className="p-4 sm:p-5 space-y-4 border-b border-[var(--mp-border)]">
            {proj.legalBalls === 0 && proj.wickets === 0 && match.status === 'LIVE' && (
              <section className="rounded-xl border border-[var(--mp-border)] bg-[var(--mp-surface-alt)]/55 p-3.5 space-y-2.5">
                <div>
                  <h3 className="text-xs font-bold text-[var(--mp-text-primary)]">Choose the opening lineup</h3>
                  <p className="mt-0.5 text-[11px] text-[var(--mp-text-secondary)]">Pick the first two batters and opening bowler before the first ball.</p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <label className="text-xs font-semibold text-[var(--mp-text-secondary)]">
                    Striker
                    <select aria-label="Opening striker" value={match.innings[match.currentInningsIndex]?.activeStrikerId ?? ''}
                      onChange={(event) => onSelectOpeningBatters(event.target.value, match.innings[match.currentInningsIndex]?.activeNonStrikerId ?? '')}
                      className="mt-1.5 w-full min-h-[52px] rounded-lg border border-[var(--mp-border)] bg-[var(--mp-surface)] px-3 text-base text-[var(--mp-text-primary)]">
                      {proj.battingTeam.players.map((player) => <option key={player.id} value={player.id} disabled={player.id === match.innings[match.currentInningsIndex]?.activeNonStrikerId}>{player.name}</option>)}
                    </select>
                  </label>
                  <label className="text-xs font-semibold text-[var(--mp-text-secondary)]">
                    Non-striker
                    <select aria-label="Opening non-striker" value={match.innings[match.currentInningsIndex]?.activeNonStrikerId ?? ''}
                      onChange={(event) => onSelectOpeningBatters(match.innings[match.currentInningsIndex]?.activeStrikerId ?? '', event.target.value)}
                      className="mt-1.5 w-full min-h-[52px] rounded-lg border border-[var(--mp-border)] bg-[var(--mp-surface)] px-3 text-base text-[var(--mp-text-primary)]">
                      {proj.battingTeam.players.map((player) => <option key={player.id} value={player.id} disabled={player.id === match.innings[match.currentInningsIndex]?.activeStrikerId}>{player.name}</option>)}
                    </select>
                  </label>
                  <label className="text-xs font-semibold text-[var(--mp-text-secondary)]">
                    Opening bowler
                    <select aria-label="Opening bowler" value={match.innings[match.currentInningsIndex]?.activeBowlerId ?? ''}
                      onChange={(event) => onChangeBowler(event.target.value)}
                      className="mt-1.5 w-full min-h-[52px] rounded-lg border border-[var(--mp-border)] bg-[var(--mp-surface)] px-3 text-base text-[var(--mp-text-primary)]">
                      {proj.bowlingTeam.players.map((player) => <option key={player.id} value={player.id}>{player.name}</option>)}
                    </select>
                  </label>
                </div>
              </section>
            )}
            {match.mode === 'QUICK' ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs text-[var(--mp-text-secondary)]">
                  <span>Quick-score mode · Summary scoring</span>
                  <span>Extras: {proj.extrasTotal}</span>
                </div>
                <label className="flex flex-col sm:flex-row sm:items-center items-stretch gap-2.5 text-xs font-semibold text-[var(--mp-text-secondary)]">
                  Bowler
                  <select aria-label="Active bowler" value={proj.awaitingBowlerChange ? '' : proj.currentBowler?.playerId ?? ''}
                    onChange={(event) => onChangeBowler(event.target.value)} disabled={isScoringDisabled}
                    className={`w-full sm:w-auto min-h-[52px] sm:min-h-[44px] rounded-xl border px-3 text-base sm:text-sm font-semibold bg-[var(--mp-surface)] text-[var(--mp-text-primary)] ${proj.awaitingBowlerChange ? 'border-[var(--mp-warning)] ring-2 ring-[var(--mp-warning)]/25' : 'border-[var(--mp-border)]'}`}>
                    {proj.awaitingBowlerChange && <option value="" disabled>Select a new bowler to continue</option>}
                    {nextOverBowlers.map((bowler) => <option key={bowler.id} value={bowler.id}>{bowler.name} ({bowler.role})</option>)}
                  </select>
                  {proj.awaitingBowlerChange && <span className="text-[var(--mp-warning)]">Over complete — choose a new bowler</span>}
                </label>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--mp-text-secondary)]">
                    At the crease
                  </span>
                  <button
                    type="button"
                    onClick={onSwapStrike}
                    disabled={isScoringDisabled}
                    className="min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-semibold text-[var(--mp-accent)] hover:bg-[var(--mp-accent-soft)] inline-flex items-center gap-1.5 transition-colors disabled:opacity-40"
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5" />
                    <span>Swap Strike</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {[proj.striker, proj.nonStriker].filter(Boolean).map((batter) => (
                    <div
                      key={batter!.playerId}
                      className={`rounded-xl px-3.5 py-2.5 border flex items-center justify-between ${
                        batter!.isStriker
                          ? 'bg-[var(--mp-accent-soft)]/70 border-[var(--mp-accent)]/40'
                          : 'bg-[var(--mp-surface-alt)]/50 border-[var(--mp-border)]'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[var(--mp-text-primary)] truncate">
                          {batter!.shortName}
                          {batter!.isStriker && (
                            <span className="ml-1 text-[var(--mp-accent)] font-bold">*</span>
                          )}
                        </p>
                        <p className="text-[11px] text-[var(--mp-text-secondary)] font-mono-num">
                          SR {batter!.strikeRate.toFixed(1)} · {batter!.fours}x4 · {batter!.sixes}x6
                        </p>
                      </div>
                      <div className="text-right font-mono-num shrink-0 ml-2">
                        <span className="text-lg font-bold text-[var(--mp-text-primary)]">
                          {batter!.runs}
                        </span>
                        <span className="text-xs text-[var(--mp-text-secondary)] ml-1">
                          ({batter!.balls})
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Bowler Row */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 w-full sm:w-auto min-w-0">
                    <label
                      htmlFor="active-bowler-select"
                      className="text-xs font-semibold text-[var(--mp-text-secondary)] shrink-0"
                    >
                      Bowler
                    </label>
                    <select
                      id="active-bowler-select"
                      value={proj.awaitingBowlerChange ? '' : proj.currentBowler?.playerId ?? ''}
                      onChange={(e) => onChangeBowler(e.target.value)}
                      disabled={isScoringDisabled}
                      className={`w-full sm:w-auto sm:min-w-[12rem] min-h-[52px] sm:min-h-[44px] rounded-xl border px-3 text-base sm:text-sm font-semibold bg-[var(--mp-surface)] text-[var(--mp-text-primary)] transition-colors ${
                        proj.awaitingBowlerChange
                          ? 'border-[var(--mp-warning)] ring-2 ring-[var(--mp-warning)]/25'
                          : 'border-[var(--mp-border)]'
                      }`}
                    >
                      {proj.awaitingBowlerChange && <option value="" disabled>Select a new bowler to continue</option>}
                      {nextOverBowlers.map((bw) => (
                        <option key={bw.id} value={bw.id}>
                          {bw.shortName} ({bw.role})
                        </option>
                      ))}
                    </select>
                    {proj.awaitingBowlerChange && (
                      <span className="text-xs font-semibold text-[var(--mp-warning)] sm:whitespace-nowrap">
                        Over complete — choose a new bowler
                      </span>
                    )}
                  </div>

                  {proj.currentBowler && (
                    <span className="font-mono-num text-xs text-[var(--mp-text-secondary)]">
                      {proj.currentBowler.oversDisplay}–{proj.currentBowler.maidens}–
                      {proj.currentBowler.runsConceded}–{proj.currentBowler.wickets}
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* This Over Strip */}
            <div className="flex items-center justify-between gap-3 pt-3 border-t border-[var(--mp-border)]">
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar min-h-[40px]">
                <span className="text-xs font-semibold text-[var(--mp-text-secondary)] shrink-0">
                  This over
                </span>
                {proj.currentOverBalls.length === 0 ? (
                  <span className="text-xs text-[var(--mp-text-secondary)]">
                    Ready for first delivery
                  </span>
                ) : (
                  proj.currentOverBalls.map((ball) => (
                    <BallChip
                      key={ball.eventId}
                      ball={ball}
                      onClick={() => onOpenAdmin(ball.eventId, 'balls')}
                    />
                  ))
                )}
              </div>
              {proj.currentOverBalls.length > 0 && (
                <span className="text-[11px] text-[var(--mp-text-secondary)] shrink-0 hidden sm:inline">
                  Tap chip to edit
                </span>
              )}
            </div>
          </div>

          {/* One-Tap Scoring Keypad */}
          <div className="p-4 sm:p-5 bg-[var(--mp-surface-alt)]/35 space-y-3">
            {/* Primary Runs Grid */}
            <div className="grid grid-cols-4 gap-2.5">
              {[0, 1, 2, 3].map((r) => (
                <motion.button
                  key={r}
                  type="button"
                  whileTap={{ scale: 0.95 }}
                  disabled={isBallEntryDisabled}
                  onClick={() => triggerRun(r)}
                  aria-label={`Record ${r} run${r !== 1 ? 's' : ''}`}
                  className="h-14 sm:h-16 rounded-2xl border border-[var(--mp-border)] bg-[var(--mp-surface)] text-[var(--mp-text-primary)] font-display text-2xl font-bold tabular-nums hover:border-[var(--mp-accent)]/60 hover:bg-[var(--mp-surface-alt)]/70 transition-colors disabled:opacity-40 cursor-pointer"
                >
                  {r}
                </motion.button>
              ))}

              <motion.button
                type="button"
                whileTap={{ scale: 0.95 }}
                disabled={isBallEntryDisabled}
                onClick={() => triggerRun(4)}
                aria-label="Record boundary four"
                className="h-14 sm:h-16 rounded-2xl border border-[var(--mp-accent)]/35 bg-[var(--mp-accent-soft)] text-[var(--mp-accent)] font-display text-2xl font-bold tabular-nums hover:brightness-95 transition-all disabled:opacity-40 cursor-pointer flex flex-col items-center justify-center leading-none"
              >
                <span>4</span>
                <span className="text-[10px] font-sans font-semibold mt-0.5 opacity-80">Four</span>
              </motion.button>

              <motion.button
                type="button"
                whileTap={{ scale: 0.95 }}
                disabled={isBallEntryDisabled}
                onClick={() => triggerRun(5)}
                aria-label="Record 5 runs"
                className="h-14 sm:h-16 rounded-2xl border border-[var(--mp-border)] bg-[var(--mp-surface)] text-[var(--mp-text-primary)] font-display text-2xl font-bold tabular-nums hover:border-[var(--mp-accent)]/60 transition-colors disabled:opacity-40 cursor-pointer"
              >
                5
              </motion.button>

              <motion.button
                type="button"
                whileTap={{ scale: 0.95 }}
                disabled={isBallEntryDisabled}
                onClick={() => triggerRun(6)}
                aria-label="Record boundary six"
                className="h-14 sm:h-16 rounded-2xl border border-[var(--mp-six)]/35 bg-[var(--mp-six-soft)] text-[var(--mp-six)] font-display text-2xl font-bold tabular-nums hover:brightness-95 transition-all disabled:opacity-40 cursor-pointer flex flex-col items-center justify-center leading-none"
              >
                <span>6</span>
                <span className="text-[10px] font-sans font-semibold mt-0.5 opacity-85">Six</span>
              </motion.button>

              <motion.button
                type="button"
                whileTap={{ scale: 0.95 }}
                disabled={isBallEntryDisabled}
                onClick={() => setWicketOpen(true)}
                aria-label="Record wicket"
                className="h-14 sm:h-16 rounded-2xl border border-[var(--mp-danger)]/35 bg-[var(--mp-danger-soft)] text-[var(--mp-danger)] font-display text-2xl font-bold hover:brightness-95 transition-all disabled:opacity-40 cursor-pointer flex flex-col items-center justify-center leading-none"
              >
                <span>W</span>
                <span className="text-[10px] font-sans font-semibold mt-0.5 opacity-85">Wicket</span>
              </motion.button>
            </div>

            {/* Extras Row */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                disabled={isBallEntryDisabled}
                onClick={triggerQuickWide}
                className="min-h-[48px] px-3 rounded-xl border border-[var(--mp-warning)]/30 bg-[var(--mp-warning-soft)] text-[var(--mp-warning)] text-xs font-bold hover:brightness-95 transition-all disabled:opacity-40 whitespace-nowrap"
              >
                Wide +1
              </motion.button>
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                disabled={isBallEntryDisabled}
                onClick={triggerQuickNoBall}
                className="min-h-[48px] px-3 rounded-xl border border-[var(--mp-warning)]/30 bg-[var(--mp-warning-soft)] text-[var(--mp-warning)] text-xs font-bold hover:brightness-95 transition-all disabled:opacity-40 whitespace-nowrap"
              >
                No-ball +1
              </motion.button>
              <button
                type="button"
                disabled={isBallEntryDisabled}
                onClick={() => setExtrasState({ open: true, mode: 'BYE' })}
                className="min-h-[48px] px-3 rounded-xl border border-[var(--mp-border)] bg-[var(--mp-surface)] text-[var(--mp-text-primary)] text-xs font-semibold hover:bg-[var(--mp-surface-alt)] transition-colors disabled:opacity-40 whitespace-nowrap"
              >
                Byes / LB
              </button>
              <button
                type="button"
                disabled={isBallEntryDisabled}
                onClick={() => setExtrasState({ open: true, mode: 'NOBALL_EXTRA' })}
                className="min-h-[48px] px-3 rounded-xl border border-[var(--mp-border)] bg-[var(--mp-surface)] text-[var(--mp-text-primary)] text-xs font-semibold hover:bg-[var(--mp-surface-alt)] transition-colors disabled:opacity-40 whitespace-nowrap"
              >
                Extras / Penalty
              </button>
            </div>

            {/* Utility Footer Row */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--mp-border)]">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onUndo}
                  disabled={activeEventsCount === 0}
                  className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[var(--mp-border)] bg-[var(--mp-surface)] text-xs font-semibold text-[var(--mp-text-primary)] hover:bg-[var(--mp-surface-alt)] inline-flex items-center gap-1.5 transition-colors disabled:opacity-40"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                  <span>Undo</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAdmin(undefined, 'balls')}
                  className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[var(--mp-border)] bg-[var(--mp-surface)] text-xs font-semibold text-[var(--mp-text-primary)] hover:bg-[var(--mp-surface-alt)] inline-flex items-center gap-1.5 transition-colors"
                >
                  <History className="w-3.5 h-3.5" />
                  <span>Edit Ball</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAdmin(undefined, 'manual')}
                  className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[var(--mp-border)] bg-[var(--mp-surface)] text-xs font-semibold text-[var(--mp-text-primary)] hover:bg-[var(--mp-surface-alt)] transition-colors hidden sm:inline-flex items-center"
                >
                  Adjust Score
                </button>
              </div>

              <div className="flex items-center gap-1.5 text-xs text-[var(--mp-text-secondary)]">
                <Check className="w-3.5 h-3.5 text-[var(--mp-accent)]" />
                <span>{lastTapFeedback ?? 'Synced'}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num">v{match.version}</span>
              </div>
            </div>
          </div>
        </section>

        {/* RIGHT: Synchronized Public Spectator Mirror */}
        <aside aria-label="Live public spectator mirror" className="lg:col-span-5 space-y-3">
          <div className="flex items-center justify-between px-1">
            <div>
              <h2 className="text-sm font-bold text-[var(--mp-text-primary)]">
                Public Spectator View
              </h2>
              <p className="text-xs text-[var(--mp-text-secondary)]">
                Mirrors every delivery live · No login required
              </p>
            </div>
            <a
              href={publicMatchPath(match.publicId)}
              target="_blank"
              rel="noreferrer"
              className="text-xs font-mono-num text-[var(--mp-accent)] underline-offset-2 hover:underline"
            >
              /live/{match.publicId}
            </a>
          </div>

          <PublicMatchView
            match={match}
            compact
            onShare={onOpenShare}
            onExpandFull={onExpandPublicView}
          />
        </aside>
      </div>

      {/* Contextual Wicket & Extras Sheets */}
      <WicketSheet
        open={wicketOpen}
        projection={proj}
        onClose={() => setWicketOpen(false)}
        onConfirm={(delivery) => {
          onRecordDelivery(delivery);
          setLastTapFeedback('Wicket recorded');
        }}
      />
      <ExtrasSheet
        open={extrasState.open}
        initialMode={extrasState.mode}
        onClose={() => setExtrasState((s) => ({ ...s, open: false }))}
        onConfirm={(delivery) => {
          onRecordDelivery(delivery);
          setLastTapFeedback('Extras recorded');
        }}
      />
    </div>
  );
}
