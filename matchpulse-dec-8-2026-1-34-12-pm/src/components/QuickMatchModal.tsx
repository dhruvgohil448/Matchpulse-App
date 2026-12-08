import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import type { ScoringMode } from '../domain/types';

interface QuickMatchModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (params: {
    teamAName: string;
    teamBName: string;
    overs: number;
    venue: string;
    mode: ScoringMode;
    battingFirst: 'A' | 'B';
  }) => void;
}

const OVER_PRESETS = [5, 6, 8, 10, 15, 20];

export function QuickMatchModal({ open, onClose, onCreate }: QuickMatchModalProps) {
  const [teamAName, setTeamAName] = useState('');
  const [teamBName, setTeamBName] = useState('');
  const [overs, setOvers] = useState<number>(10);
  const [venue, setVenue] = useState('Local Turf Arena');
  const [mode, setMode] = useState<ScoringMode>('DETAILED');
  const [battingFirst, setBattingFirst] = useState<'A' | 'B'>('A');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const a = teamAName.trim();
    const b = teamBName.trim();
    if (!a || !b) {
      setError('Enter both team names to start scoring.');
      return;
    }
    if (a.toLowerCase() === b.toLowerCase()) {
      setError('Team A and Team B must have different names.');
      return;
    }
    if (!Number.isFinite(overs) || overs < 1 || overs > 50) {
      setError('Overs per innings must be between 1 and 50.');
      return;
    }
    setError(null);
    onCreate({
      teamAName: a,
      teamBName: b,
      overs,
      venue,
      mode,
      battingFirst,
    });
    setTeamAName('');
    setTeamBName('');
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="quick-match-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/55 backdrop-blur-[2px]"
          />
          <motion.form
            onSubmit={handleSubmit}
            initial={{ opacity: 0, y: 28, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl bg-[var(--mp-surface)] border border-[var(--mp-border)] shadow-2xl overflow-hidden"
          >
            <div className="sm:hidden w-10 h-1.5 rounded-full bg-[var(--mp-border)] mx-auto mt-3" />

            <div className="flex items-center justify-between px-5 pt-5 pb-4 border-b border-[var(--mp-border)]">
              <div>
                <h2
                  id="quick-match-title"
                  className="text-lg font-bold tracking-tight text-[var(--mp-text-primary)]"
                >
                  Start a Quick Match
                </h2>
                <p className="text-xs text-[var(--mp-text-secondary)] mt-0.5">
                  No tournament or roster registration required — score in seconds
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close quick match dialog"
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-[var(--mp-text-secondary)] hover:bg-[var(--mp-surface-alt)]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-5 max-h-[75vh] overflow-y-auto">
              {error && (
                <div
                  role="alert"
                  className="rounded-xl bg-[var(--mp-danger-soft)] border border-[var(--mp-danger)]/30 px-3.5 py-2.5 text-xs font-medium text-[var(--mp-danger)]"
                >
                  {error}
                </div>
              )}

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
                      if (error) setError(null);
                    }}
                    placeholder="e.g. Deccan Strikers"
                    className="w-full min-h-[44px] rounded-xl border border-[var(--mp-border)] bg-[var(--mp-surface)] px-3.5 text-sm text-[var(--mp-text-primary)]"
                  />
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
                      if (error) setError(null);
                    }}
                    placeholder="e.g. Apex Chargers"
                    className="w-full min-h-[44px] rounded-xl border border-[var(--mp-border)] bg-[var(--mp-surface)] px-3.5 text-sm text-[var(--mp-text-primary)]"
                  />
                </div>
              </div>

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

                <div>
                  <span className="block text-xs font-semibold text-[var(--mp-text-secondary)] mb-1.5">
                    Batting first
                  </span>
                  <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[var(--mp-surface-alt)]">
                    <button
                      type="button"
                      onClick={() => setBattingFirst('A')}
                      className={`min-h-[38px] px-2 rounded-lg text-xs font-semibold truncate transition-colors ${
                        battingFirst === 'A'
                          ? 'bg-[var(--mp-surface)] text-[var(--mp-text-primary)] shadow-xs'
                          : 'text-[var(--mp-text-secondary)]'
                      }`}
                    >
                      {teamAName.trim() || 'Team A'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setBattingFirst('B')}
                      className={`min-h-[38px] px-2 rounded-lg text-xs font-semibold truncate transition-colors ${
                        battingFirst === 'B'
                          ? 'bg-[var(--mp-surface)] text-[var(--mp-text-primary)] shadow-xs'
                          : 'text-[var(--mp-text-secondary)]'
                      }`}
                    >
                      {teamBName.trim() || 'Team B'}
                    </button>
                  </div>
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
                  className="w-full min-h-[44px] rounded-xl border border-[var(--mp-border)] bg-[var(--mp-surface)] px-3.5 text-sm text-[var(--mp-text-primary)]"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 px-5 py-4 border-t border-[var(--mp-border)] bg-[var(--mp-surface-alt)]/50">
              <button
                type="button"
                onClick={onClose}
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
    </AnimatePresence>
  );
}
