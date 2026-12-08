import { useState } from 'react';
import { motion } from 'motion/react';
import { Moon, Sun } from 'lucide-react';

interface AdminLoginProps {
  darkMode: boolean;
  onToggleTheme: () => void;
  onSuccess: () => Promise<void> | void;
}

export function AdminLogin({ darkMode, onToggleTheme, onSuccess }: AdminLoginProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const signIn = async (nextUser: string, nextPass: string) => {
    setBusy(true);
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ username: nextUser.trim(), password: nextPass }),
      });
      if (response.ok) {
        setError(null);
        await onSuccess();
      return;
      }
      setError(response.status === 401 ? 'The username or password is incorrect.' : 'The admin service is unavailable. Try again shortly.');
    } catch {
      setError('Could not reach the admin service. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void signIn(username, password);
  };

  return (
    <div className="min-h-screen bg-[var(--mp-bg)] text-[var(--mp-text-primary)] flex flex-col">
      <header className="h-14 border-b border-[var(--mp-border)] bg-[var(--mp-surface)]/92 backdrop-blur-md">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between">
          <div className="inline-flex items-center gap-2.5 text-lg font-display font-bold tracking-tight">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <rect width="24" height="24" rx="7" fill="var(--mp-score-hero)" />
              <path
                d="M5.5 12.5H9L10.8 8L13.3 16L15.1 11.5H18.5"
                stroke="#46D49B"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span>MatchPulse</span>
          </div>
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
            className="min-h-[40px] px-3 rounded-xl text-xs font-semibold text-[var(--mp-text-secondary)] hover:text-[var(--mp-text-primary)] inline-flex items-center gap-1.5"
          >
            {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            <span>{darkMode ? 'Light' : 'Dark'}</span>
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          className="w-full max-w-md"
        >
          <div className="mp-turf-hero rounded-2xl px-6 py-6 text-[var(--mp-on-score-hero)]">
            <p className="text-xs font-semibold tracking-wide text-[#46D49B]">Admin desk</p>
            <h1 className="font-display text-3xl font-bold tracking-tight mt-1">
              Sign in to run the match.
            </h1>
            <p className="text-sm text-[var(--mp-on-score-hero-muted)] mt-2 leading-relaxed">
              Organizer access only. Sign in to manage matches, tournaments, and live score links.
            </p>
          </div>

          <form
            onSubmit={handleSubmit}
            className="mt-4 rounded-2xl border border-[var(--mp-border)] bg-[var(--mp-surface)] p-5 sm:p-6 space-y-4"
          >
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
                htmlFor="admin-username"
                className="block text-xs font-semibold text-[var(--mp-text-secondary)] mb-1.5"
              >
                Username
              </label>
              <input
                id="admin-username"
                name="username"
                autoComplete="username"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  if (error) setError(null);
                }}
                className="w-full min-h-[44px] rounded-xl border border-[var(--mp-border)] bg-[var(--mp-surface)] px-3.5 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="block text-xs font-semibold text-[var(--mp-text-secondary)] mb-1.5"
              >
                Password
              </label>
              <input
                id="admin-password"
                name="password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error) setError(null);
                }}
                className="w-full min-h-[44px] rounded-xl border border-[var(--mp-border)] bg-[var(--mp-surface)] px-3.5 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full min-h-[46px] rounded-xl bg-[var(--mp-accent)] text-[var(--mp-on-accent)] text-sm font-semibold hover:bg-[var(--mp-accent-hover)]"
            >
              {busy ? 'Signing in…' : 'Sign in'}
            </button>
          </form>
        </motion.div>
      </main>
    </div>
  );
}
