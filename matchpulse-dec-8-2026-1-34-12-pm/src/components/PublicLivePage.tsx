import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import type { MatchRecord } from '../domain/types';
import { publicMatchUrl } from '../lib/publicLink';
import { PublicMatchView } from './PublicMatchView';

const THEME_KEY = 'matchpulse_theme_v1';

interface PublicLivePageProps {
  publicId: string;
}

export function PublicLivePage({ publicId }: PublicLivePageProps) {
  const [match, setMatch] = useState<MatchRecord | null>(null);
  const [waiting, setWaiting] = useState(true);
  const [darkMode, setDarkMode] = useState(() => {
    try {
      return localStorage.getItem(THEME_KEY) === 'dark';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  useEffect(() => {
    let cancelled = false;

    const apply = (raw: string) => {
      try {
        const parsed = JSON.parse(raw) as MatchRecord;
        if (!parsed?.publicId || parsed.publicId !== publicId) return;
        if (!cancelled) {
          setMatch(parsed);
          setWaiting(false);
        }
      } catch {
        // ignore a partial event
      }
    };

    const pull = async () => {
      try {
        const response = await fetch(`/api/live/${encodeURIComponent(publicId)}`, {
          cache: 'no-store',
        });
        if (!response.ok) return;
        apply(await response.text());
      } catch {
        // keep waiting for the next poll or stream event
      }
    };

    void pull();
    const poll = window.setInterval(pull, 1000);
    const stream = new EventSource(`/api/live/${encodeURIComponent(publicId)}/events`);
    stream.addEventListener('match', (event) => {
      apply((event as MessageEvent).data);
    });

    return () => {
      cancelled = true;
      window.clearInterval(poll);
      stream.close();
    };
  }, [publicId]);

  const shareThisLink = async () => {
    const url = publicMatchUrl(publicId);
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: match ? `${match.teamA.name} vs ${match.teamB.name}` : 'MatchPulse live',
          url,
        });
        return;
      } catch {
        // fall through to copy
      }
    }
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // the address bar already shows the view-only link
    }
  };

  return (
    <div className="min-h-screen bg-[var(--mp-bg)] text-[var(--mp-text-primary)]">
      <header className="sticky top-0 z-30 h-14 border-b border-[var(--mp-border)] bg-[var(--mp-surface)]/92 backdrop-blur-md">
        <div className="max-w-3xl mx-auto h-full px-4 flex items-center justify-between gap-3">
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
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-[var(--mp-accent)]">View only</span>
            <button
              type="button"
              onClick={() => setDarkMode((value) => !value)}
              aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
              className="min-h-[40px] min-w-[40px] rounded-xl text-[var(--mp-text-secondary)] inline-flex items-center justify-center"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-6">
        {match ? (
          <PublicMatchView match={match} onShare={shareThisLink} />
        ) : (
          <section className="rounded-2xl border border-[var(--mp-border)] bg-[var(--mp-surface)] p-8 text-center space-y-2">
            <h1 className="font-display text-2xl font-bold">
              {waiting ? 'Waiting for the live score' : 'Score unavailable'}
            </h1>
            <p className="text-sm text-[var(--mp-text-secondary)]">
              This page only shows the current match. The score appears here as soon as the scorer updates it.
            </p>
          </section>
        )}
      </main>
    </div>
  );
}
