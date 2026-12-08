import { createPortal } from 'react-dom';
import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import type { DeliveryInput } from '../domain/types';
import { useModalEnvironment } from '../hooks/useModalEnvironment';

export type ExtrasMode = 'BYE' | 'LEG_BYE' | 'WIDE_EXTRA' | 'NOBALL_EXTRA' | 'PENALTY';

interface ExtrasSheetProps {
  open: boolean;
  initialMode: ExtrasMode;
  onClose: () => void;
  onConfirm: (delivery: DeliveryInput) => void;
}

const MODES: { id: ExtrasMode; label: string; hint: string }[] = [
  { id: 'BYE', label: 'Byes', hint: 'Legal ball · team extras, not batter runs' },
  { id: 'LEG_BYE', label: 'Leg Byes', hint: 'Legal ball · off pad/body, not batter runs' },
  { id: 'WIDE_EXTRA', label: 'Wide + Runs', hint: 'Re-bowled · 1 penalty run + extra runs taken' },
  { id: 'NOBALL_EXTRA', label: 'No-Ball + Bat', hint: 'Re-bowled · 1 penalty + bat runs, Free Hit next' },
  { id: 'PENALTY', label: 'Penalty Runs', hint: 'Awarded to batting team (e.g. helmet hit)' },
];

export function ExtrasSheet({ open, initialMode, onClose, onConfirm }: ExtrasSheetProps) {
  const [mode, setMode] = useState<ExtrasMode>(initialMode);
  const [runs, setRuns] = useState<number>(initialMode === 'PENALTY' ? 5 : 1);
  useModalEnvironment(open, onClose);

  const activeMeta = MODES.find((m) => m.id === mode) ?? MODES[0];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const zero = { wide: 0, noBall: 0, bye: 0, legBye: 0, penalty: 0 };

    if (mode === 'BYE') {
      onConfirm({
        batRuns: 0,
        extras: { ...zero, bye: runs },
        completedRuns: runs,
        boundary: 'NONE',
        dismissal: null,
      });
    } else if (mode === 'LEG_BYE') {
      onConfirm({
        batRuns: 0,
        extras: { ...zero, legBye: runs },
        completedRuns: runs,
        boundary: 'NONE',
        dismissal: null,
      });
    } else if (mode === 'WIDE_EXTRA') {
      onConfirm({
        batRuns: 0,
        extras: { ...zero, wide: 1 + runs },
        completedRuns: runs,
        boundary: 'NONE',
        dismissal: null,
      });
    } else if (mode === 'NOBALL_EXTRA') {
      onConfirm({
        batRuns: runs,
        extras: { ...zero, noBall: 1 },
        completedRuns: runs,
        boundary: runs === 4 ? 'FOUR' : runs === 6 ? 'SIX' : 'NONE',
        dismissal: null,
      });
    } else {
      onConfirm({
        batRuns: 0,
        extras: { ...zero, penalty: runs },
        completedRuns: 0,
        boundary: 'NONE',
        dismissal: null,
      });
    }
    onClose();
  };

  return createPortal(
    <AnimatePresence>
      {open && (
        <div
          className="mp-dialog-layer fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="extras-sheet-title"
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
                  id="extras-sheet-title"
                  className="text-lg font-bold tracking-tight text-[var(--mp-text-primary)]"
                >
                  Extras &amp; Other Runs
                </h2>
                <p className="text-xs text-[var(--mp-text-secondary)] mt-0.5">{activeMeta.hint}</p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close extras dialog"
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-[var(--mp-text-secondary)] hover:bg-[var(--mp-surface-alt)] transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mp-sheet-content p-5 space-y-5">
              <div className="flex flex-wrap gap-2">
                {MODES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setMode(m.id);
                      if (m.id === 'PENALTY') setRuns(5);
                      else if (runs === 5) setRuns(1);
                    }}
                    className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors whitespace-nowrap ${
                      mode === m.id
                        ? 'bg-[var(--mp-accent)] text-[var(--mp-on-accent)] border-transparent'
                        : 'bg-[var(--mp-surface-alt)] text-[var(--mp-text-primary)] border-[var(--mp-border)]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <div>
                <span className="block text-xs font-semibold text-[var(--mp-text-secondary)] mb-2">
                  {mode === 'NOBALL_EXTRA'
                    ? 'Runs scored off bat (+ 1 no-ball penalty)'
                    : mode === 'WIDE_EXTRA'
                      ? 'Additional runs taken (+ 1 wide penalty)'
                      : 'Runs awarded'}
                </span>
                <div className="grid grid-cols-6 gap-2">
                  {(mode === 'NOBALL_EXTRA' ? [0, 1, 2, 3, 4, 6] : [1, 2, 3, 4, 5, 6]).map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setRuns(val)}
                      className={`min-h-[48px] rounded-xl text-base font-bold font-mono-num border transition-all ${
                        runs === val
                          ? 'bg-[var(--mp-warning)] text-white border-transparent scale-[1.02]'
                          : 'bg-[var(--mp-surface-alt)] text-[var(--mp-text-primary)] border-[var(--mp-border)]'
                      }`}
                    >
                      {val}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="mp-sheet-footer flex items-center justify-end gap-3 px-5 py-4 border-t border-[var(--mp-border)] bg-[var(--mp-surface-alt)]/50">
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
                Record Delivery
              </button>
            </div>
          </motion.form>
        </div>
      )}
    </AnimatePresence>, document.body);
}
