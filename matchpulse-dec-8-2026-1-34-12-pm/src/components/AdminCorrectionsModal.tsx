import { createPortal } from 'react-dom';
import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ShieldCheck, X } from 'lucide-react';
import { formatChip, getActiveProjection } from '../domain/cricketEngine';
import type { DeliveryInput, MatchRecord } from '../domain/types';
import { useModalEnvironment } from '../hooks/useModalEnvironment';

interface AdminCorrectionsModalProps {
  open: boolean;
  match: MatchRecord;
  initialEventId?: string;
  initialTab?: 'balls' | 'manual' | 'audit';
  onClose: () => void;
  onCorrectDelivery: (eventId: string, replacement: DeliveryInput, reason: string) => void;
  onManualAdjust: (deltaRuns: number, deltaWickets: number, reason: string) => void;
}

const ZERO_EXTRAS = { wide: 0, noBall: 0, bye: 0, legBye: 0, penalty: 0 };

const REPLACEMENT_PRESETS: { label: string; input: DeliveryInput }[] = [
  { label: '0 (Dot)', input: { batRuns: 0, extras: { ...ZERO_EXTRAS }, completedRuns: 0, boundary: 'NONE', dismissal: null } },
  { label: '1 Run', input: { batRuns: 1, extras: { ...ZERO_EXTRAS }, completedRuns: 1, boundary: 'NONE', dismissal: null } },
  { label: '2 Runs', input: { batRuns: 2, extras: { ...ZERO_EXTRAS }, completedRuns: 2, boundary: 'NONE', dismissal: null } },
  { label: '4 (Four)', input: { batRuns: 4, extras: { ...ZERO_EXTRAS }, completedRuns: 4, boundary: 'FOUR', dismissal: null } },
  { label: '6 (Six)', input: { batRuns: 6, extras: { ...ZERO_EXTRAS }, completedRuns: 6, boundary: 'SIX', dismissal: null } },
  { label: 'Wide +1', input: { batRuns: 0, extras: { ...ZERO_EXTRAS, wide: 1 }, completedRuns: 0, boundary: 'NONE', dismissal: null } },
  { label: 'No-ball +1', input: { batRuns: 0, extras: { ...ZERO_EXTRAS, noBall: 1 }, completedRuns: 0, boundary: 'NONE', dismissal: null } },
];

export function AdminCorrectionsModal({
  open,
  match,
  initialEventId,
  initialTab = 'balls',
  onClose,
  onCorrectDelivery,
  onManualAdjust,
}: AdminCorrectionsModalProps) {
  const [tab, setTab] = useState<'balls' | 'manual' | 'audit'>(initialTab);
  const [selectedEventId, setSelectedEventId] = useState<string>(initialEventId ?? '');
  const [selectedPresetIndex, setSelectedPresetIndex] = useState<number>(3); // default 4
  const [editReason, setEditReason] = useState<string>('');
  const [deltaRuns, setDeltaRuns] = useState<number>(0);
  const [deltaWickets, setDeltaWickets] = useState<number>(0);
  const [manualReason, setManualReason] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  useModalEnvironment(open, onClose);

  const proj = getActiveProjection(match);
  const activeEvents = match.events
    .filter((e) => !e.isVoided && e.inningsNumber === (proj?.number ?? 1))
    .slice(-12)
    .reverse();

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setError(null);
      if (initialEventId) {
        setSelectedEventId(initialEventId);
      } else if (activeEvents[0]) {
        setSelectedEventId(activeEvents[0].id);
      }
    }
  }, [open, initialEventId, initialTab]);

  const selectedEvent = activeEvents.find((e) => e.id === selectedEventId) ?? activeEvents[0];

  const handleApplyBallEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEvent) return;
    if (!editReason.trim()) {
      setError('Enter a brief audit reason before committing a score correction.');
      return;
    }
    onCorrectDelivery(
      selectedEvent.id,
      REPLACEMENT_PRESETS[selectedPresetIndex].input,
      editReason.trim()
    );
    setEditReason('');
    setError(null);
    onClose();
  };

  const handleApplyManual = (e: React.FormEvent) => {
    e.preventDefault();
    if (deltaRuns === 0 && deltaWickets === 0) {
      setError('Specify a non-zero run or wicket adjustment.');
      return;
    }
    if (!manualReason.trim()) {
      setError('Provide a reason for this manual scoreboard adjustment.');
      return;
    }
    onManualAdjust(deltaRuns, deltaWickets, manualReason.trim());
    setDeltaRuns(0);
    setDeltaWickets(0);
    setManualReason('');
    setError(null);
    onClose();
  };

  return createPortal(
    <AnimatePresence>
      {open && (
        <div
          className="mp-dialog-layer fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-corrections-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="mp-dialog-backdrop fixed inset-0 bg-black/55 backdrop-blur-[2px]"
          />
          <motion.div
            initial={{ opacity: 0, y: 28, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="mp-bottom-sheet relative z-10 w-full sm:max-w-xl rounded-t-3xl sm:rounded-2xl bg-[var(--mp-surface)] border border-[var(--mp-border)] shadow-2xl overflow-hidden"
          >
            <div className="sm:hidden w-10 h-1.5 rounded-full bg-[var(--mp-border)] mx-auto mt-3" />

            <div className="mp-sheet-header flex items-center justify-between px-5 pt-5 pb-4 border-b border-[var(--mp-border)]">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-5 h-5 text-[var(--mp-info)] shrink-0" />
                <div>
                  <h2
                    id="admin-corrections-title"
                    className="text-lg font-bold tracking-tight text-[var(--mp-text-primary)]"
                  >
                    Admin Corrections &amp; Audit
                  </h2>
                  <p className="text-xs text-[var(--mp-text-secondary)]">
                    Every edit replays the scoreboard atomically and preserves audit history
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close admin corrections dialog"
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-[var(--mp-text-secondary)] hover:bg-[var(--mp-surface-alt)]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Segmented Modal Tabs */}
            <div className="px-5 pt-3.5 pb-0 border-b border-[var(--mp-border)] flex items-center gap-2">
              {(
                [
                  { id: 'balls', label: 'Edit Delivery' },
                  { id: 'manual', label: 'Manual Override' },
                  { id: 'audit', label: `Audit Log (${match.auditLog.length})` },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setTab(item.id);
                    setError(null);
                  }}
                  className={`min-h-[40px] px-3 pb-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
                    tab === item.id
                      ? 'border-[var(--mp-info)] text-[var(--mp-info)]'
                      : 'border-transparent text-[var(--mp-text-secondary)] hover:text-[var(--mp-text-primary)]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="mp-sheet-content p-5">
              {error && (
                <div
                  role="alert"
                  className="mb-4 rounded-xl bg-[var(--mp-danger-soft)] border border-[var(--mp-danger)]/30 px-3.5 py-2.5 text-xs font-medium text-[var(--mp-danger)]"
                >
                  {error}
                </div>
              )}

              {tab === 'balls' && (
                <form onSubmit={handleApplyBallEdit} className="space-y-4">
                  {activeEvents.length === 0 ? (
                    <p className="text-sm text-[var(--mp-text-secondary)] py-6 text-center">
                      No deliveries recorded in this innings yet.
                    </p>
                  ) : (
                    <>
                      <div>
                        <span className="block text-xs font-semibold text-[var(--mp-text-secondary)] mb-2">
                          1. Select recent delivery to correct
                        </span>
                        <div className="flex flex-wrap gap-2">
                          {activeEvents.map((ev) => {
                            const { chip } = formatChip(ev.input);
                            const active = ev.id === selectedEvent?.id;
                            return (
                              <button
                                key={ev.id}
                                type="button"
                                onClick={() => setSelectedEventId(ev.id)}
                                className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-mono-num font-semibold transition-colors ${
                                  active
                                    ? 'bg-[var(--mp-info)] text-white border-transparent'
                                    : 'bg-[var(--mp-surface-alt)] text-[var(--mp-text-primary)] border-[var(--mp-border)]'
                                }`}
                              >
                                #{ev.sequence} · {chip}
                                {ev.isEdited ? ' (edited)' : ''}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <span className="block text-xs font-semibold text-[var(--mp-text-secondary)] mb-2">
                          2. Replacement value
                        </span>
                        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                          {REPLACEMENT_PRESETS.map((preset, idx) => (
                            <button
                              key={preset.label}
                              type="button"
                              onClick={() => setSelectedPresetIndex(idx)}
                              className={`min-h-[42px] px-2.5 rounded-xl border text-xs font-semibold transition-colors ${
                                selectedPresetIndex === idx
                                  ? 'bg-[var(--mp-accent)] text-[var(--mp-on-accent)] border-transparent'
                                  : 'bg-[var(--mp-surface)] text-[var(--mp-text-primary)] border-[var(--mp-border)]'
                              }`}
                            >
                              {preset.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="correction-reason"
                          className="block text-xs font-semibold text-[var(--mp-text-secondary)] mb-1.5"
                        >
                          3. Audit reason (required)
                        </label>
                        <input
                          id="correction-reason"
                          type="text"
                          value={editReason}
                          onChange={(e) => setEditReason(e.target.value)}
                          placeholder="e.g. Umpire signalled four after boundary check"
                          className="w-full min-h-[44px] rounded-xl border border-[var(--mp-border)] bg-[var(--mp-surface)] px-3.5 text-sm text-[var(--mp-text-primary)]"
                        />
                      </div>

                      {selectedEvent && (
                        <div className="rounded-xl bg-[var(--mp-info-soft)] px-4 py-3 text-xs text-[var(--mp-info)] flex items-center justify-between">
                          <span>
                            Preview: Ball #{selectedEvent.sequence}{' '}
                            <strong>{formatChip(selectedEvent.input).chip}</strong> →{' '}
                            <strong>{REPLACEMENT_PRESETS[selectedPresetIndex].label}</strong>
                          </span>
                          <span className="font-mono-num">v{match.version} → v{match.version + 1}</span>
                        </div>
                      )}

                      <div className="flex justify-end pt-2">
                        <button
                          type="submit"
                          className="min-h-[44px] px-5 py-2 rounded-xl text-sm font-semibold bg-[var(--mp-info)] text-white hover:brightness-95 transition-all"
                        >
                          Apply Correction
                        </button>
                      </div>
                    </>
                  )}
                </form>
              )}

              {tab === 'manual' && (
                <form onSubmit={handleApplyManual} className="space-y-4">
                  <p className="text-xs text-[var(--mp-text-secondary)] leading-relaxed">
                    Use manual override when joining a match mid-play or applying an umpire adjudication.
                    This records a structured adjustment without fabricating ball-by-ball player stats.
                  </p>
                  <div className="grid grid-cols-2 gap-3.5">
                    <div>
                      <label
                        htmlFor="manual-runs"
                        className="block text-xs font-semibold text-[var(--mp-text-secondary)] mb-1.5"
                      >
                        Run delta (+/-)
                      </label>
                      <input
                        id="manual-runs"
                        type="number"
                        value={deltaRuns}
                        onChange={(e) => setDeltaRuns(Number(e.target.value))}
                        className="w-full min-h-[44px] rounded-xl border border-[var(--mp-border)] bg-[var(--mp-surface)] px-3.5 text-sm font-mono-num text-[var(--mp-text-primary)]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="manual-wkts"
                        className="block text-xs font-semibold text-[var(--mp-text-secondary)] mb-1.5"
                      >
                        Wicket delta (+/-)
                      </label>
                      <input
                        id="manual-wkts"
                        type="number"
                        value={deltaWickets}
                        onChange={(e) => setDeltaWickets(Number(e.target.value))}
                        className="w-full min-h-[44px] rounded-xl border border-[var(--mp-border)] bg-[var(--mp-surface)] px-3.5 text-sm font-mono-num text-[var(--mp-text-primary)]"
                      />
                    </div>
                  </div>
                  <div>
                    <label
                      htmlFor="manual-reason"
                      className="block text-xs font-semibold text-[var(--mp-text-secondary)] mb-1.5"
                    >
                      Adjudication reason (required)
                    </label>
                    <input
                      id="manual-reason"
                      type="text"
                      value={manualReason}
                      onChange={(e) => setManualReason(e.target.value)}
                      placeholder="e.g. Umpire awarded 5 penalty runs for slow over rate"
                      className="w-full min-h-[44px] rounded-xl border border-[var(--mp-border)] bg-[var(--mp-surface)] px-3.5 text-sm text-[var(--mp-text-primary)]"
                    />
                  </div>
                  <div className="flex justify-end pt-2">
                    <button
                      type="submit"
                      className="min-h-[44px] px-5 py-2 rounded-xl text-sm font-semibold bg-[var(--mp-info)] text-white hover:brightness-95 transition-all"
                    >
                      Commit Override
                    </button>
                  </div>
                </form>
              )}

              {tab === 'audit' && (
                <div className="space-y-3">
                  {match.auditLog.length === 0 ? (
                    <p className="text-sm text-[var(--mp-text-secondary)] py-6 text-center">
                      No admin corrections or undos recorded for this match yet.
                    </p>
                  ) : (
                    <ul className="divide-y divide-[var(--mp-border)]">
                      {match.auditLog.map((entry) => (
                        <li key={entry.id} className="py-3 space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-[var(--mp-text-primary)]">
                              {entry.actor} · {entry.action.replace(/_/g, ' ')}
                            </span>
                            <span className="font-mono-num text-[var(--mp-text-secondary)]">
                              v{entry.version}
                            </span>
                          </div>
                          <p className="text-xs font-mono-num text-[var(--mp-info)]">
                            {entry.before} → {entry.after}
                          </p>
                          <p className="text-xs text-[var(--mp-text-secondary)]">{entry.reason}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>, document.body);
}
