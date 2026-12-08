import { createPortal } from 'react-dom';
import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Award, X } from 'lucide-react';
import { projectInnings } from '../domain/cricketEngine';
import type { MatchRecord } from '../domain/types';
import { useModalEnvironment } from '../hooks/useModalEnvironment';

export function PlayerOfMatchImpact({ match }: { match: MatchRecord }) {
  const [open, setOpen] = useState(false);
  useModalEnvironment(open, () => setOpen(false));
  if (!match.playerOfMatchId) return null;
  const teams = [match.teamA, match.teamB];
  const team = teams.find((side) => side.players.some((player) => player.id === match.playerOfMatchId));
  const player = team?.players.find((item) => item.id === match.playerOfMatchId);
  if (!player || !team) return null;

  const batting = match.innings.map((innings) => projectInnings(match, innings.number)?.batters.find((item) => item.playerId === player.id)).filter(Boolean);
  const bowling = match.innings.map((innings) => projectInnings(match, innings.number)?.bowlers.find((item) => item.playerId === player.id)).filter(Boolean);
  const battingRuns = batting.reduce((total, item) => total + (item?.runs ?? 0), 0);
  const ballsFaced = batting.reduce((total, item) => total + (item?.balls ?? 0), 0);
  const fours = batting.reduce((total, item) => total + (item?.fours ?? 0), 0);
  const sixes = batting.reduce((total, item) => total + (item?.sixes ?? 0), 0);
  const legalBalls = bowling.reduce((total, item) => total + (item?.legalBalls ?? 0), 0);
  const runsConceded = bowling.reduce((total, item) => total + (item?.runsConceded ?? 0), 0);
  const wickets = bowling.reduce((total, item) => total + (item?.wickets ?? 0), 0);
  const catches = match.events.filter((event) => event.input.dismissal?.type === 'CAUGHT' && event.input.dismissal.fielderName?.toLowerCase() === player.name.toLowerCase()).length;
  const hasBatting = ballsFaced > 0 || battingRuns > 0;
  const hasBowling = legalBalls > 0 || runsConceded > 0 || wickets > 0;

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label={`View ${player.name}'s player of the match contribution`}
        className="inline-flex items-center gap-1.5 text-left text-xs text-[var(--mp-on-score-hero-muted)] hover:text-white underline decoration-dotted underline-offset-4 transition-colors">
        <Award className="w-3.5 h-3.5 text-amber-300" />
        <span>Player of the Match: <strong className="text-white">{player.name}</strong></span>
      </button>
      {createPortal(
        <AnimatePresence>
        {open && (
          <div className="mp-dialog-layer fixed inset-0 z-[70] flex items-end sm:items-center justify-center p-0 sm:p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false); }}>
            <motion.div className="absolute inset-0 bg-black/55 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
            <motion.section role="dialog" aria-modal="true" aria-labelledby="pom-impact-title"
              initial={{ opacity: 0, y: 16, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 10, scale: 0.98 }}
              className="mp-bottom-sheet relative w-full max-w-sm rounded-t-3xl sm:rounded-3xl border border-[var(--mp-border)] bg-[var(--mp-surface)] p-5 shadow-2xl">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="w-11 h-11 rounded-2xl grid place-items-center bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300"><Award className="w-6 h-6" /></span>
                  <div><p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--mp-accent)]">Match impact</p><h2 id="pom-impact-title" className="font-display text-lg font-bold text-[var(--mp-text-primary)]">{player.name}</h2><p className="text-xs text-[var(--mp-text-secondary)]">{team.name} · Player of the Match</p></div>
                </div>
                <button type="button" onClick={() => setOpen(false)} aria-label="Close player contribution" className="min-h-[38px] min-w-[38px] rounded-xl text-[var(--mp-text-secondary)] hover:bg-[var(--mp-surface-alt)] grid place-items-center"><X className="w-4 h-4" /></button>
              </div>
              <div className="mt-5 grid grid-cols-2 gap-2.5">
                {hasBatting && <Contribution label="Batting" value={`${battingRuns} runs`} detail={`${ballsFaced} balls · ${fours} fours · ${sixes} sixes`} />}
                {hasBowling && <Contribution label="Bowling" value={`${wickets} wicket${wickets === 1 ? '' : 's'}`} detail={`${Math.floor(legalBalls / 6)}.${legalBalls % 6} overs · ${runsConceded} runs`} />}
                {catches > 0 && <Contribution label="Fielding" value={`${catches} catch${catches === 1 ? '' : 'es'}`} detail="Caught dismissals" />}
                {!hasBatting && !hasBowling && catches === 0 && <p className="col-span-2 rounded-2xl bg-[var(--mp-surface-alt)] p-4 text-sm text-[var(--mp-text-secondary)]">This match record has no individual delivery stats for this player.</p>}
              </div>
              <p className="mt-4 text-[11px] text-[var(--mp-text-secondary)]">Contribution totals come from the recorded scorecard.</p>
            </motion.section>
          </div>
        )}
        </AnimatePresence>,
        document.body
      )}
    </>
  );
}

function Contribution({ label, value, detail }: { label: string; value: string; detail: string }) {
  return <div className="rounded-2xl border border-[var(--mp-border)] bg-[var(--mp-surface-alt)]/60 p-3.5"><p className="text-[10px] font-bold uppercase tracking-wider text-[var(--mp-text-secondary)]">{label}</p><p className="mt-1 text-lg font-display font-bold text-[var(--mp-text-primary)]">{value}</p><p className="mt-0.5 text-[11px] leading-4 text-[var(--mp-text-secondary)]">{detail}</p></div>;
}
