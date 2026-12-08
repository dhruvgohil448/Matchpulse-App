import { createPortal } from 'react-dom';
import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Plus, X } from 'lucide-react';
import { validateTournamentSetup } from '../domain/setupValidation';
import { useModalEnvironment } from '../hooks/useModalEnvironment';

export interface CreateTournamentInput {
  name: string;
  season: string;
  location: string;
  overs: number;
  teamNames: string[];
}

interface CreateTournamentModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (input: CreateTournamentInput) => void;
}

const OVER_PRESETS = [5, 6, 8, 10, 15, 20];

export function CreateTournamentModal({ open, onClose, onCreate }: CreateTournamentModalProps) {
  const [name, setName] = useState('');
  const [season, setSeason] = useState('');
  const [location, setLocation] = useState('');
  const [overs, setOvers] = useState(10);
  const [teamNames, setTeamNames] = useState(['', '']);
  const [error, setError] = useState<string | null>(null);

  const reset = () => {
    setName('');
    setSeason('');
    setLocation('');
    setOvers(10);
    setTeamNames(['', '']);
    setError(null);
  };

  const close = () => {
    reset();
    onClose();
  };
  useModalEnvironment(open, close);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const names = teamNames.map((team) => team.trim()).filter(Boolean);
    const validationError = validateTournamentSetup({ name: trimmedName, teamNames: names, overs });
    if (validationError) {
      setError(validationError);
      return;
    }
    onCreate({
      name: trimmedName,
      season: season.trim(),
      location: location.trim(),
      overs,
      teamNames: names,
    });
    reset();
  };

  return createPortal(
    <AnimatePresence>
      {open && (
        <div
          className="mp-dialog-layer fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-tournament-title"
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
            className="mp-bottom-sheet relative z-10 w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl bg-[var(--mp-surface)] border border-[var(--mp-border)] shadow-2xl overflow-hidden"
          >
            <div className="sm:hidden w-10 h-1.5 rounded-full bg-[var(--mp-border)] mx-auto mt-3" />
            <div className="mp-sheet-header flex items-center justify-between px-5 pt-5 pb-4 border-b border-[var(--mp-border)]">
              <div>
                <h2
                  id="create-tournament-title"
                  className="text-lg font-bold tracking-tight text-[var(--mp-text-primary)]"
                >
                  Create a tournament
                </h2>
                <p className="text-xs text-[var(--mp-text-secondary)] mt-0.5">
                  Name the league and the teams that will play in it
                </p>
              </div>
              <button
                type="button"
                onClick={close}
                aria-label="Close create tournament dialog"
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-[var(--mp-text-secondary)] hover:bg-[var(--mp-surface-alt)]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mp-sheet-content p-5 space-y-4">
              {error && (
                <div
                  role="alert"
                  className="rounded-xl bg-[var(--mp-danger-soft)] border border-[var(--mp-danger)]/30 px-3.5 py-2.5 text-xs font-medium text-[var(--mp-danger)]"
                >
                  {error}
                </div>
              )}

              <div>
                <label
                  htmlFor="tour-name"
                  className="block text-xs font-semibold text-[var(--mp-text-secondary)] mb-1.5"
                >
                  Tournament name
                </label>
                <input
                  id="tour-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Sunday Box League"
                  className="w-full min-h-[44px] rounded-xl border border-[var(--mp-border)] bg-[var(--mp-surface)] px-3.5 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label
                    htmlFor="tour-season"
                    className="block text-xs font-semibold text-[var(--mp-text-secondary)] mb-1.5"
                  >
                    Season
                  </label>
                  <input
                    id="tour-season"
                    value={season}
                    onChange={(e) => setSeason(e.target.value)}
                    placeholder="Winter 2026"
                    className="w-full min-h-[44px] rounded-xl border border-[var(--mp-border)] bg-[var(--mp-surface)] px-3.5 text-sm"
                  />
                </div>
                <div>
                  <label
                    htmlFor="tour-location"
                    className="block text-xs font-semibold text-[var(--mp-text-secondary)] mb-1.5"
                  >
                    Ground
                  </label>
                  <input
                    id="tour-location"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Turf ground"
                    className="w-full min-h-[44px] rounded-xl border border-[var(--mp-border)] bg-[var(--mp-surface)] px-3.5 text-sm"
                  />
                </div>
              </div>

              <div>
                <span className="block text-xs font-semibold text-[var(--mp-text-secondary)] mb-2">
                  Overs per innings
                </span>
                <div className="grid grid-cols-6 gap-2">
                  {OVER_PRESETS.map((value) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setOvers(value)}
                      className={`min-h-[44px] rounded-xl font-mono-num text-sm font-bold border transition-colors ${
                        overs === value
                          ? 'bg-[var(--mp-accent)] text-[var(--mp-on-accent)] border-transparent'
                          : 'bg-[var(--mp-surface-alt)] text-[var(--mp-text-primary)] border-[var(--mp-border)]'
                      }`}
                    >
                      {value}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[var(--mp-text-secondary)]">Teams</span>
                  <button
                    type="button"
                    onClick={() => setTeamNames((prev) => [...prev, ''])}
                    className="min-h-[32px] px-2 text-xs font-semibold text-[var(--mp-accent)] inline-flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add team
                  </button>
                </div>
                {teamNames.map((team, index) => (
                  <div key={index} className="flex items-center gap-2">
                    <input
                      aria-label={`Team ${index + 1}`}
                      value={team}
                      onChange={(e) =>
                        setTeamNames((prev) => prev.map((item, i) => (i === index ? e.target.value : item)))
                      }
                      placeholder={`Team ${index + 1}`}
                      className="flex-1 min-h-[44px] rounded-xl border border-[var(--mp-border)] bg-[var(--mp-surface)] px-3.5 text-sm"
                    />
                    {teamNames.length > 2 && (
                      <button
                        type="button"
                        aria-label={`Remove team ${index + 1}`}
                        onClick={() => setTeamNames((prev) => prev.filter((_, i) => i !== index))}
                        className="min-h-[44px] min-w-[44px] rounded-xl text-[var(--mp-text-secondary)] hover:text-[var(--mp-danger)] hover:bg-[var(--mp-danger-soft)]"
                      >
                        <X className="w-4 h-4 mx-auto" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 px-5 py-4 border-t border-[var(--mp-border)] bg-[var(--mp-surface-alt)]/50">
              <button
                type="button"
                onClick={close}
                className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium text-[var(--mp-text-secondary)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[44px] px-5 py-2 rounded-xl text-sm font-semibold bg-[var(--mp-accent)] text-[var(--mp-on-accent)] hover:bg-[var(--mp-accent-hover)]"
              >
                Create tournament
              </button>
            </div>
          </motion.form>
        </div>
      )}
    </AnimatePresence>, document.body);
}
