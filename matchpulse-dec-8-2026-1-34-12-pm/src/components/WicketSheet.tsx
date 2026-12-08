import { createPortal } from 'react-dom';
import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import type { DeliveryInput, DismissalType, ProjectedInnings } from '../domain/types';
import { useModalEnvironment } from '../hooks/useModalEnvironment';

interface WicketSheetProps {
  open: boolean;
  projection: ProjectedInnings;
  onClose: () => void;
  onConfirm: (delivery: DeliveryInput) => void;
}

const DISMISSAL_OPTIONS: { type: DismissalType; label: string; needsFielder?: boolean }[] = [
  { type: 'CAUGHT', label: 'Caught', needsFielder: true },
  { type: 'BOWLED', label: 'Bowled' },
  { type: 'LBW', label: 'LBW' },
  { type: 'RUN_OUT', label: 'Run Out', needsFielder: true },
  { type: 'STUMPED', label: 'Stumped', needsFielder: true },
  { type: 'HIT_WICKET', label: 'Hit Wicket' },
];

export function WicketSheet({ open, projection, onClose, onConfirm }: WicketSheetProps) {
  useModalEnvironment(open, onClose);
  const [dismissalType, setDismissalType] = useState<DismissalType>('CAUGHT');
  const [dismissedId, setDismissedId] = useState<string>(projection.striker?.playerId ?? '');
  const [nextBatterId, setNextBatterId] = useState('');
  const [completedRuns, setCompletedRuns] = useState<number>(0);
  const [fielderName, setFielderName] = useState<string>(
    projection.bowlingTeam.players[2]?.shortName ?? ''
  );

  const effectiveDismissedId =
    dismissalType === 'RUN_OUT'
      ? dismissedId || projection.striker?.playerId || ''
      : projection.striker?.playerId || '';

  const effectiveNextId = nextBatterId || undefined;
  const activeOption = DISMISSAL_OPTIONS.find((o) => o.type === dismissalType);

  useEffect(() => {
    if (!open) return;
    setDismissalType(projection.isFreeHit ? 'RUN_OUT' : 'CAUGHT');
    setDismissedId(projection.striker?.playerId ?? '');
    setNextBatterId('');
    setCompletedRuns(0);
    setFielderName(projection.bowlingTeam.players[2]?.shortName ?? '');
  }, [open, projection.number, projection.wickets, projection.striker?.playerId]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (projection.availableNextBatters.length > 0 && !effectiveNextId) return;
    const runs = dismissalType === 'RUN_OUT' ? completedRuns : 0;
    onConfirm({
      batRuns: runs,
      extras: { wide: 0, noBall: 0, bye: 0, legBye: 0, penalty: 0 },
      completedRuns: runs,
      boundary: 'NONE',
      dismissal: {
        type: dismissalType,
        dismissedBatterId: effectiveDismissedId,
        fielderName: activeOption?.needsFielder ? fielderName.trim() || undefined : undefined,
        nextBatterId: effectiveNextId,
      },
    });
    setCompletedRuns(0);
    onClose();
  };

  return createPortal(
    <AnimatePresence>
      {open && (
        <div
          className="mp-dialog-layer fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="wicket-sheet-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="mp-dialog-backdrop fixed inset-0 bg-black/55 backdrop-blur-[2px]"
          />
          <motion.form
            onSubmit={handleSubmit}
            initial={{ opacity: 0, y: 28, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="mp-bottom-sheet relative z-10 w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-[var(--mp-surface)] border border-[var(--mp-border)] shadow-2xl overflow-hidden"
          >
            <div className="sm:hidden w-10 h-1.5 rounded-full bg-[var(--mp-border)] mx-auto mt-3" />

            <div className="mp-sheet-header flex items-center justify-between px-5 pt-5 pb-4 border-b border-[var(--mp-border)]">
              <div>
                <h2
                  id="wicket-sheet-title"
                  className="text-lg font-bold tracking-tight text-[var(--mp-text-primary)]"
                >
                  Record Wicket
                </h2>
                <p className="text-xs text-[var(--mp-text-secondary)] mt-0.5">
                  {projection.isFreeHit
                    ? 'Free hit active — only Run Out applies under standard rules'
                    : `Bowler: ${projection.currentBowler?.name ?? 'Current bowler'}`}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close wicket dialog"
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-[var(--mp-text-secondary)] hover:bg-[var(--mp-surface-alt)] transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mp-sheet-content p-5 space-y-5">
              {/* Dismissal type grid */}
              <div>
                <span className="block text-xs font-semibold text-[var(--mp-text-secondary)] mb-2">
                  Dismissal type
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {DISMISSAL_OPTIONS.map((opt) => {
                    const disabled = projection.isFreeHit && opt.type !== 'RUN_OUT';
                    const active = dismissalType === opt.type;
                    return (
                      <button
                        key={opt.type}
                        type="button"
                        disabled={disabled}
                        onClick={() => setDismissalType(opt.type)}
                        className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold border transition-all whitespace-nowrap ${
                          active
                            ? 'bg-[var(--mp-danger)] text-white border-transparent'
                            : 'bg-[var(--mp-surface-alt)] text-[var(--mp-text-primary)] border-[var(--mp-border)] hover:border-[var(--mp-danger)]/50'
                        } disabled:opacity-40 disabled:cursor-not-allowed`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Run-out specific controls */}
              {dismissalType === 'RUN_OUT' && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="dismissed-batter"
                      className="block text-xs font-semibold text-[var(--mp-text-secondary)] mb-1.5"
                    >
                      Batter out
                    </label>
                    <select
                      id="dismissed-batter"
                      value={effectiveDismissedId}
                      onChange={(e) => setDismissedId(e.target.value)}
                      className="w-full min-h-[44px] rounded-xl border border-[var(--mp-border)] bg-[var(--mp-surface)] px-3 text-sm text-[var(--mp-text-primary)]"
                    >
                      {projection.striker && (
                        <option value={projection.striker.playerId}>
                          {projection.striker.shortName} (Striker)
                        </option>
                      )}
                      {projection.nonStriker && (
                        <option value={projection.nonStriker.playerId}>
                          {projection.nonStriker.shortName} (Non-striker)
                        </option>
                      )}
                    </select>
                  </div>
                  <div>
                    <span className="block text-xs font-semibold text-[var(--mp-text-secondary)] mb-1.5">
                      Runs completed
                    </span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {[0, 1, 2].map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setCompletedRuns(r)}
                          className={`min-h-[44px] rounded-xl text-sm font-semibold font-mono-num border transition-colors ${
                            completedRuns === r
                              ? 'bg-[var(--mp-accent)] text-[var(--mp-on-accent)] border-transparent'
                              : 'bg-[var(--mp-surface-alt)] text-[var(--mp-text-primary)] border-[var(--mp-border)]'
                          }`}
                        >
                          {r}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Fielder input when applicable */}
              {activeOption?.needsFielder && (
                <div>
                  <label
                    htmlFor="fielder-name"
                    className="block text-xs font-semibold text-[var(--mp-text-secondary)] mb-1.5"
                  >
                    Fielder / Wicketkeeper (optional)
                  </label>
                  <input
                    id="fielder-name"
                    type="text"
                    value={fielderName}
                    onChange={(e) => setFielderName(e.target.value)}
                    placeholder="e.g. T. Gupta"
                    className="w-full min-h-[44px] rounded-xl border border-[var(--mp-border)] bg-[var(--mp-surface)] px-3 text-sm text-[var(--mp-text-primary)]"
                  />
                </div>
              )}

              {/* Next batter */}
              <div>
                <label
                  htmlFor="next-batter"
                  className="block text-xs font-semibold text-[var(--mp-text-secondary)] mb-1.5"
                >
                  Incoming batter
                </label>
                {projection.availableNextBatters.length > 0 ? (
                  <select
                    id="next-batter"
                    value={effectiveNextId ?? ''}
                    onChange={(e) => setNextBatterId(e.target.value)}
                    required
                    className="w-full min-h-[44px] rounded-xl border border-[var(--mp-border)] bg-[var(--mp-surface)] px-3 text-sm text-[var(--mp-text-primary)]"
                  >
                    <option value="" disabled>Select the incoming batter</option>
                    {projection.availableNextBatters.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} · {p.role}
                      </option>
                    ))}
                  </select>
                ) : (
                  <p className="text-xs text-[var(--mp-danger)] font-medium">
                    No remaining batters — recording this wicket will end the innings (All Out).
                  </p>
                )}
              </div>
            </div>

            <div className="mp-sheet-footer flex items-center justify-end gap-3 px-5 py-4 border-t border-[var(--mp-border)] bg-[var(--mp-surface-alt)]/50">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium text-[var(--mp-text-secondary)] hover:text-[var(--mp-text-primary)] transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={projection.availableNextBatters.length > 0 && !effectiveNextId}
                className="min-h-[44px] px-5 py-2 rounded-xl text-sm font-semibold bg-[var(--mp-danger)] text-white hover:brightness-95 active:scale-[0.98] transition-all"
              >
                Confirm Wicket
              </button>
            </div>
          </motion.form>
        </div>
      )}
    </AnimatePresence>, document.body);
}
