import { createPortal } from 'react-dom';
import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Coins, X } from 'lucide-react';
import type { ScoringMode, Team } from '../domain/types';
import { validateQuickMatchSetup } from '../domain/setupValidation';
import { useModalEnvironment } from '../hooks/useModalEnvironment';

interface QuickMatchModalProps {
  open: boolean;
  onClose: () => void;
  recentTeams: Team[];
  onCreate: (params: {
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
  }) => void;
}

const OVER_PRESETS = [5, 6, 8, 10, 15, 20];

function blankNames(count: number, current: string[] = []): string[] {
  return Array.from({ length: count }, (_, index) => current[index] ?? '');
}

export function QuickMatchModal({ open, onClose, recentTeams, onCreate }: QuickMatchModalProps) {
  const [teamAName, setTeamAName] = useState('');
  const [teamBName, setTeamBName] = useState('');
  const [overs, setOvers] = useState<number>(10);
  const [venue, setVenue] = useState('');
  const [mode, setMode] = useState<ScoringMode>('DETAILED');
  const [seriesMatchCount, setSeriesMatchCount] = useState('1');
  const [tossWinner, setTossWinner] = useState<'A' | 'B' | null>(null);
  const [tossDecision, setTossDecision] = useState<'BAT' | 'BOWL'>('BAT');
  const [coinFace, setCoinFace] = useState<'HEADS' | 'TAILS' | null>(null);
  const [flipping, setFlipping] = useState(false);
  const [playersPerTeam, setPlayersPerTeam] = useState(11);
  const [teamAPlayers, setTeamAPlayers] = useState<string[]>(() => blankNames(11));
  const [teamBPlayers, setTeamBPlayers] = useState<string[]>(() => blankNames(11));
  const [teamAId, setTeamAId] = useState('');
  const [teamBId, setTeamBId] = useState('');
  const [openingStrikerIndex, setOpeningStrikerIndex] = useState('0');
  const [openingNonStrikerIndex, setOpeningNonStrikerIndex] = useState('1');
  const [openingBowlerIndex, setOpeningBowlerIndex] = useState('10');
  const [error, setError] = useState<string | null>(null);

  const battingFirstSide = tossWinner
    ? tossDecision === 'BAT' ? tossWinner : tossWinner === 'A' ? 'B' : 'A'
    : null;
  const openingBattingNames = battingFirstSide === 'A' ? teamAPlayers : teamBPlayers;
  const openingBowlingNames = battingFirstSide === 'A' ? teamBPlayers : teamAPlayers;
  const openingBattingTeamName = battingFirstSide === 'A' ? teamAName : teamBName;
  const openingBowlingTeamName = battingFirstSide === 'A' ? teamBName : teamAName;

  const resetForm = () => {
    setTeamAName('');
    setTeamBName('');
    setOvers(10);
    setVenue('');
    setMode('DETAILED');
    setSeriesMatchCount('1');
    setTossWinner(null);
    setTossDecision('BAT');
    setCoinFace(null);
    setFlipping(false);
    setPlayersPerTeam(11);
    setTeamAPlayers(blankNames(11));
    setTeamBPlayers(blankNames(11));
    setTeamAId('');
    setTeamBId('');
    setOpeningStrikerIndex('0');
    setOpeningNonStrikerIndex('1');
    setOpeningBowlerIndex('10');
    setError(null);
  };

  const close = () => {
    resetForm();
    onClose();
  };
  useModalEnvironment(open, close);

  const changeSquadSize = (count: number) => {
    setPlayersPerTeam(count);
    setTeamAPlayers((current) => blankNames(count, current));
    setTeamBPlayers((current) => blankNames(count, current));
    setOpeningStrikerIndex('0');
    setOpeningNonStrikerIndex('1');
    setOpeningBowlerIndex(String(count - 1));
  };

  const applyRecentSquad = (side: 'A' | 'B', teamId: string) => {
    const team = recentTeams.find((item) => item.id === teamId);
    if (side === 'A') setTeamAId(team?.id ?? '');
    else setTeamBId(team?.id ?? '');
    if (!team) return;
    if (side === 'A') setTeamAName(team.name);
    else setTeamBName(team.name);
    if (team.players.length === 0) return;
    const count = Math.min(15, Math.max(2, team.players.length));
    setPlayersPerTeam(count);
    setOpeningStrikerIndex('0');
    setOpeningNonStrikerIndex('1');
    setOpeningBowlerIndex(String(count - 1));
    const names = team.players.slice(0, count).map((player) => player.name);
    if (side === 'A') {
      setTeamAPlayers(blankNames(count, names));
      setTeamBPlayers((current) => blankNames(count, current));
    } else {
      setTeamBPlayers(blankNames(count, names));
      setTeamAPlayers((current) => blankNames(count, current));
    }
  };

  const flipCoin = () => {
    if (flipping || !teamAName.trim() || !teamBName.trim()) return;
    setFlipping(true);
    setTossWinner(null);
    window.setTimeout(() => {
      const isHeads = Math.random() < 0.5;
      const winner = isHeads ? 'A' : 'B';
      setTossWinner(winner);
      setCoinFace(isHeads ? 'HEADS' : 'TAILS');
      setFlipping(false);
    }, 850);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const a = teamAName.trim();
    const b = teamBName.trim();
    const validationError = validateQuickMatchSetup({
      teamAName: a,
      teamBName: b,
      overs,
      playersPerTeam,
    });
    if (validationError) {
      setError(validationError);
      return;
    }
    const matchCount = Number(seriesMatchCount);
    if (!Number.isInteger(matchCount) || matchCount < 1 || matchCount > 50) {
      setError('Choose between 1 and 50 matches for the series.');
      return;
    }
    if (!tossWinner) {
      setError('Flip the coin to complete the toss before starting the match.');
      return;
    }
    setError(null);
    const battingFirst = tossDecision === 'BAT' ? tossWinner : tossWinner === 'A' ? 'B' : 'A';
    onCreate({
      teamAName: a,
      teamBName: b,
      overs,
      venue,
      mode,
      battingFirst,
      playersPerTeam,
      seriesMatchCount: matchCount,
      tossWinner,
      tossDecision,
      openingStrikerIndex: Number(openingStrikerIndex),
      openingNonStrikerIndex: Number(openingNonStrikerIndex),
      openingBowlerIndex: Number(openingBowlerIndex),
      teamAPlayers: teamAPlayers.map((name) => name.trim()),
      teamBPlayers: teamBPlayers.map((name) => name.trim()),
    });
    resetForm();
    onClose();
  };

  return createPortal(
    <AnimatePresence>
      {open && (
        <div
          className="mp-dialog-layer fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="quick-match-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={close}
            className="mp-dialog-backdrop fixed inset-0 bg-black/55 backdrop-blur-[2px]"
          />
          <motion.form
            onSubmit={handleSubmit}
            initial={{ opacity: 0, y: 28, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="mp-bottom-sheet relative z-10 w-full sm:max-w-2xl rounded-t-3xl sm:rounded-2xl bg-[var(--mp-surface)] border border-[var(--mp-border)] shadow-2xl overflow-hidden"
          >
            <div className="sm:hidden w-10 h-1.5 rounded-full bg-[var(--mp-border)] mx-auto mt-3" />

            <div className="mp-sheet-header flex items-center justify-between px-5 pt-5 pb-4 border-b border-[var(--mp-border)]">
              <div>
                <h2
                  id="quick-match-title"
                  className="text-lg font-bold tracking-tight text-[var(--mp-text-primary)]"
                >
                  Start a Quick Match
                </h2>
                <p className="text-xs text-[var(--mp-text-secondary)] mt-0.5">
                  Name both teams, then enter each player
                </p>
              </div>
              <button
                type="button"
                onClick={close}
                aria-label="Close quick match dialog"
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-[var(--mp-text-secondary)] hover:bg-[var(--mp-surface-alt)]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mp-sheet-content p-5 space-y-5">
              {error && (
                <div
                  role="alert"
                  className="rounded-xl bg-[var(--mp-danger-soft)] border border-[var(--mp-danger)]/30 px-3.5 py-2.5 text-xs font-medium text-[var(--mp-danger)]"
                >
                  {error}
                </div>
              )}

              <section className="rounded-2xl border border-[var(--mp-border)] bg-[var(--mp-surface-alt)]/55 p-4 space-y-3.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-[var(--mp-text-primary)]">Quick Match series</h3>
                    <p className="text-xs text-[var(--mp-text-secondary)] mt-0.5">Create a run of standalone matches for these teams.</p>
                  </div>
                  <label htmlFor="qm-series-count" className="sr-only">Number of matches in series</label>
                  <input id="qm-series-count" type="number" inputMode="numeric" min={1} max={50} step={1} value={seriesMatchCount}
                    onChange={(event) => { setSeriesMatchCount(event.target.value); if (error) setError(null); }}
                    className="w-20 min-h-[44px] rounded-xl border border-[var(--mp-border)] bg-[var(--mp-surface)] px-3 text-center text-sm font-bold text-[var(--mp-text-primary)]" />
                </div>
                <div className="flex items-center justify-between gap-3 rounded-xl bg-[var(--mp-surface)] border border-[var(--mp-border)] p-3">
                  <div className="min-w-0">
                    <p className="text-[11px] uppercase tracking-wide font-bold text-[var(--mp-text-secondary)]">Toss</p>
                    <p className="text-sm font-semibold text-[var(--mp-text-primary)] mt-0.5" aria-live="polite">
                      {flipping ? 'The coin is in the air…' : tossWinner ? `${coinFace} · ${tossWinner === 'A' ? teamAName : teamBName} won` : 'Flip to choose who wins'}
                    </p>
                  </div>
                  <motion.div animate={flipping ? { rotateY: [0, 720], y: [0, -20, 0] } : { rotateY: 0, y: 0 }}
                    transition={flipping ? { duration: 0.85, ease: 'easeInOut' } : { duration: 0.2 }}
                    className="w-11 h-11 rounded-full shrink-0 grid place-items-center bg-gradient-to-br from-amber-300 to-amber-500 text-amber-950 shadow-md">
                    <Coins className="w-5 h-5" />
                  </motion.div>
                </div>
                <div className="grid grid-cols-[1fr_auto] items-center gap-3">
                  <div className="grid grid-cols-2 gap-1 rounded-xl bg-[var(--mp-surface-alt)] p-1">
                    {(['BAT', 'BOWL'] as const).map((decision) => (
                      <button type="button" key={decision} onClick={() => setTossDecision(decision)}
                        className={`min-h-[38px] rounded-lg text-xs font-bold transition-colors ${tossDecision === decision ? 'bg-[var(--mp-surface)] text-[var(--mp-text-primary)] shadow-sm' : 'text-[var(--mp-text-secondary)]'}`}>
                        {decision === 'BAT' ? 'Bat first' : 'Bowl first'}
                      </button>
                    ))}
                  </div>
                  <button type="button" onClick={flipCoin} disabled={flipping || !teamAName.trim() || !teamBName.trim()}
                    className="min-h-[42px] px-3 rounded-xl bg-[var(--mp-score-hero)] text-white text-xs font-bold disabled:opacity-45">
                    {tossWinner ? 'Flip again' : 'Flip coin'}
                  </button>
                </div>
                {tossWinner && <p className="text-xs text-[var(--mp-accent)] font-semibold">{tossWinner === 'A' ? teamAName : teamBName} elects to {tossDecision === 'BAT' ? 'bat' : 'bowl'} first.</p>}
              </section>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label
                    htmlFor="qm-team-a"
                    className="block text-xs font-semibold text-[var(--mp-text-secondary)] mb-1.5"
                  >
                    Team A
                  </label>
                  <input
                    id="qm-team-a"
                    type="text"
                    value={teamAName}
                    onChange={(e) => {
                      setTeamAName(e.target.value);
                      setTeamAId('');
                      if (error) setError(null);
                    }}
                    placeholder="e.g. Deccan Strikers"
                    className="w-full min-h-[44px] rounded-xl border border-[var(--mp-border)] bg-[var(--mp-surface)] px-3.5 text-sm text-[var(--mp-text-primary)]"
                  />
                  {recentTeams.length > 0 && (
                    <select
                      aria-label="Choose a recent Team A"
                      value={teamAId}
                      onChange={(e) => applyRecentSquad('A', e.target.value)}
                      className="mt-2 w-full min-h-[40px] rounded-xl border border-[var(--mp-border)] bg-[var(--mp-surface)] px-3 text-xs text-[var(--mp-text-secondary)]"
                    >
                      <option value="">Or choose a recent team</option>
                      {recentTeams.map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}
                    </select>
                  )}
                </div>
                <div>
                  <label
                    htmlFor="qm-team-b"
                    className="block text-xs font-semibold text-[var(--mp-text-secondary)] mb-1.5"
                  >
                    Team B
                  </label>
                  <input
                    id="qm-team-b"
                    type="text"
                    value={teamBName}
                    onChange={(e) => {
                      setTeamBName(e.target.value);
                      setTeamBId('');
                      if (error) setError(null);
                    }}
                    placeholder="e.g. Apex Chargers"
                    className="w-full min-h-[44px] rounded-xl border border-[var(--mp-border)] bg-[var(--mp-surface)] px-3.5 text-sm text-[var(--mp-text-primary)]"
                  />
                  {recentTeams.length > 0 && (
                    <select
                      aria-label="Choose a recent Team B"
                      value={teamBId}
                      onChange={(e) => applyRecentSquad('B', e.target.value)}
                      className="mt-2 w-full min-h-[40px] rounded-xl border border-[var(--mp-border)] bg-[var(--mp-surface)] px-3 text-xs text-[var(--mp-text-secondary)]"
                    >
                      <option value="">Or choose a recent team</option>
                      {recentTeams.map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}
                    </select>
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="qm-player-count" className="block text-xs font-semibold text-[var(--mp-text-secondary)] mb-1.5">
                  Players per team
                </label>
                <select
                  id="qm-player-count"
                  value={playersPerTeam}
                  onChange={(e) => changeSquadSize(Number(e.target.value))}
                  className="w-full min-h-[44px] rounded-xl border border-[var(--mp-border)] bg-[var(--mp-surface)] px-3.5 text-sm text-[var(--mp-text-primary)]"
                >
                  {Array.from({ length: 14 }, (_, i) => i + 2).map((count) => (
                    <option key={count} value={count}>{count} players</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <PlayerNameFields
                  teamLabel={teamAName.trim() || 'Team A'}
                  names={teamAPlayers}
                  onChange={(index, value) =>
                    setTeamAPlayers((current) => current.map((name, i) => (i === index ? value : name)))
                  }
                />
                <PlayerNameFields
                  teamLabel={teamBName.trim() || 'Team B'}
                  names={teamBPlayers}
                  onChange={(index, value) =>
                    setTeamBPlayers((current) => current.map((name, i) => (i === index ? value : name)))
                  }
                />
              </div>

              {battingFirstSide ? (
                <section className="rounded-2xl border border-[var(--mp-border)] bg-[var(--mp-surface-alt)]/55 p-4 space-y-3">
                  <div>
                    <h3 className="text-sm font-bold text-[var(--mp-text-primary)]">Opening players</h3>
                    <p className="mt-0.5 text-xs text-[var(--mp-text-secondary)]">Choose the opening pair and first bowler for {openingBattingTeamName} vs {openingBowlingTeamName}.</p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <label className="text-xs font-semibold text-[var(--mp-text-secondary)]">
                      Striker
                      <select value={openingStrikerIndex} onChange={(event) => setOpeningStrikerIndex(event.target.value)} className="mt-1.5 w-full min-h-[44px] rounded-xl border border-[var(--mp-border)] bg-[var(--mp-surface)] px-3 text-sm text-[var(--mp-text-primary)]">
                        {openingBattingNames.map((name, index) => <option key={index} value={index} disabled={String(index) === openingNonStrikerIndex}>{name.trim() || `${openingBattingTeamName || 'Batting'} Player ${index + 1}`}</option>)}
                      </select>
                    </label>
                    <label className="text-xs font-semibold text-[var(--mp-text-secondary)]">
                      Non-striker
                      <select value={openingNonStrikerIndex} onChange={(event) => setOpeningNonStrikerIndex(event.target.value)} className="mt-1.5 w-full min-h-[44px] rounded-xl border border-[var(--mp-border)] bg-[var(--mp-surface)] px-3 text-sm text-[var(--mp-text-primary)]">
                        {openingBattingNames.map((name, index) => <option key={index} value={index} disabled={String(index) === openingStrikerIndex}>{name.trim() || `${openingBattingTeamName || 'Batting'} Player ${index + 1}`}</option>)}
                      </select>
                    </label>
                    <label className="text-xs font-semibold text-[var(--mp-text-secondary)]">
                      Opening bowler
                      <select value={openingBowlerIndex} onChange={(event) => setOpeningBowlerIndex(event.target.value)} className="mt-1.5 w-full min-h-[44px] rounded-xl border border-[var(--mp-border)] bg-[var(--mp-surface)] px-3 text-sm text-[var(--mp-text-primary)]">
                        {openingBowlingNames.map((name, index) => <option key={index} value={index}>{name.trim() || `${openingBowlingTeamName || 'Bowling'} Player ${index + 1}`}</option>)}
                      </select>
                    </label>
                  </div>
                </section>
              ) : (
                <p className="text-xs text-[var(--mp-text-secondary)]">Flip the toss to choose the opening batters and bowler.</p>
              )}

              <div>
                <span className="block text-xs font-semibold text-[var(--mp-text-secondary)] mb-2">
                  Overs per innings
                </span>
                <div className="grid grid-cols-6 gap-2">
                  {OVER_PRESETS.map((ov) => (
                    <button
                      key={ov}
                      type="button"
                      onClick={() => setOvers(ov)}
                      className={`min-h-[44px] rounded-xl font-mono-num text-sm font-bold border transition-colors ${
                        overs === ov
                          ? 'bg-[var(--mp-accent)] text-[var(--mp-on-accent)] border-transparent'
                          : 'bg-[var(--mp-surface-alt)] text-[var(--mp-text-primary)] border-[var(--mp-border)]'
                      }`}
                    >
                      {ov}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <span className="block text-xs font-semibold text-[var(--mp-text-secondary)] mb-1.5">
                    Scoring detail
                  </span>
                  <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[var(--mp-surface-alt)]">
                    {(
                      [
                        { id: 'DETAILED', label: 'Detailed' },
                        { id: 'QUICK', label: 'Quick Score' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setMode(opt.id)}
                        className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors ${
                          mode === opt.id
                            ? 'bg-[var(--mp-surface)] text-[var(--mp-text-primary)] shadow-xs'
                            : 'text-[var(--mp-text-secondary)]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl bg-[var(--mp-surface-alt)] px-3 py-2.5 text-xs text-[var(--mp-text-secondary)]">
                  Match setup · {Number(seriesMatchCount) || 1} {(Number(seriesMatchCount) || 1) === 1 ? 'match' : 'matches'} · toss required before scoring
                </div>
              </div>

              <div>
                <label
                  htmlFor="qm-venue"
                  className="block text-xs font-semibold text-[var(--mp-text-secondary)] mb-1.5"
                >
                  Ground / Venue (optional)
                </label>
                <input
                  id="qm-venue"
                  type="text"
                  value={venue}
                  onChange={(e) => setVenue(e.target.value)}
                  placeholder="Ground name"
                  className="w-full min-h-[44px] rounded-xl border border-[var(--mp-border)] bg-[var(--mp-surface)] px-3.5 text-sm text-[var(--mp-text-primary)]"
                />
              </div>
            </div>

            <div className="mp-sheet-footer flex items-center justify-end gap-3 px-5 py-4 border-t border-[var(--mp-border)] bg-[var(--mp-surface-alt)]/50">
              <button
                type="button"
                onClick={close}
                className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium text-[var(--mp-text-secondary)] hover:text-[var(--mp-text-primary)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[44px] px-5 py-2 rounded-xl text-sm font-semibold bg-[var(--mp-accent)] text-[var(--mp-on-accent)] hover:bg-[var(--mp-accent-hover)] transition-colors"
              >
                Start Scoring
              </button>
            </div>
          </motion.form>
        </div>
      )}
    </AnimatePresence>, document.body);
}

function PlayerNameFields({
  teamLabel,
  names,
  onChange,
}: {
  teamLabel: string;
  names: string[];
  onChange: (index: number, value: string) => void;
}) {
  return (
    <fieldset className="space-y-2 min-w-0">
      <legend className="text-xs font-semibold text-[var(--mp-text-secondary)]">
        {teamLabel} players
      </legend>
      {names.map((name, index) => (
        <input
          key={index}
          aria-label={`${teamLabel} player ${index + 1}`}
          value={name}
          onChange={(event) => onChange(index, event.target.value)}
          placeholder={`Player ${index + 1}`}
          className="w-full min-h-[40px] rounded-xl border border-[var(--mp-border)] bg-[var(--mp-surface)] px-3 text-sm text-[var(--mp-text-primary)]"
        />
      ))}
    </fieldset>
  );
}
