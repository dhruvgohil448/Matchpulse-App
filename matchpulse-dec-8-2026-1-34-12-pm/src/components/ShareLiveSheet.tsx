import { createPortal } from 'react-dom';
import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Copy, Globe, Link2, Share2, X } from 'lucide-react';
import { getActiveProjection } from '../domain/cricketEngine';
import type { MatchRecord } from '../domain/types';
import { publicMatchUrl } from '../lib/publicLink';
import { useModalEnvironment } from '../hooks/useModalEnvironment';

interface ShareLiveSheetProps {
  open: boolean;
  match: MatchRecord;
  onClose: () => void;
  onToggleVisibility: () => void;
}

export function ShareLiveSheet({
  open,
  match,
  onClose,
  onToggleVisibility,
}: ShareLiveSheetProps) {
  const [copied, setCopied] = useState(false);
  const [shareStatus, setShareStatus] = useState<string | null>(null);
  useModalEnvironment(open, onClose);

  const proj = getActiveProjection(match);
  const publicUrl = publicMatchUrl(match.publicId);
  const shareMessage = `${match.teamA.name} vs ${match.teamB.name}\nWatch the live cricket score and ball-by-ball updates:\n${publicUrl}`;
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(shareMessage)}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl);
    } catch {
      // Clipboard fallback in restricted iframe
    }
    setCopied(true);
    setShareStatus('Link copied to clipboard');
    window.setTimeout(() => setCopied(false), 2000);
  };

  const handleNativeShare = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `${match.teamA.name} vs ${match.teamB.name} · MatchPulse`,
          text: `${match.teamA.name} vs ${match.teamB.name} — Watch the live score:`,
          url: publicUrl,
        });
        setShareStatus('Shared via system sheet');
        return;
      } catch {
        // User canceled or unsupported in iframe; fall back to copy
      }
    }
    await handleCopy();
  };

  return createPortal(
    <AnimatePresence>
      {open && (
        <div
          className="mp-dialog-layer fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="share-live-title"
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
            className="mp-bottom-sheet relative z-10 w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-[var(--mp-surface)] border border-[var(--mp-border)] shadow-2xl overflow-hidden"
          >
            <div className="sm:hidden w-10 h-1.5 rounded-full bg-[var(--mp-border)] mx-auto mt-3" />

            <div className="mp-sheet-header flex items-center justify-between px-5 pt-5 pb-4 border-b border-[var(--mp-border)]">
              <div>
                <h2
                  id="share-live-title"
                  className="text-lg font-bold tracking-tight text-[var(--mp-text-primary)]"
                >
                  Share Live Scoreboard
                </h2>
                <p className="text-xs text-[var(--mp-text-secondary)] mt-0.5">
                  Anyone with this link watches live in any browser — no signup needed
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close share dialog"
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-[var(--mp-text-secondary)] hover:bg-[var(--mp-surface-alt)]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mp-sheet-content p-5 space-y-4">
              {/* WhatsApp / Chat Link Preview Card */}
              <div className="rounded-xl border border-[var(--mp-border)] bg-[var(--mp-surface-alt)]/60 overflow-hidden">
                <div className="mp-turf-hero px-4 py-3 text-[var(--mp-on-score-hero)] flex items-center justify-between">
                  <div>
                    <p className="text-[11px] text-[var(--mp-on-score-hero-muted)]">
                      {match.tournamentName ?? 'MatchPulse Live'}
                    </p>
                    <p className="font-display font-bold text-base">
                      {match.teamA.name} vs {match.teamB.name}
                    </p>
                  </div>
                  {proj && (
                    <div className="text-right font-mono-num">
                      <p className="text-lg font-bold leading-none">
                        {proj.runs}/{proj.wickets}
                      </p>
                      <p className="text-[11px] text-[var(--mp-on-score-hero-muted)] mt-0.5">
                        {proj.oversDisplay} ov
                      </p>
                    </div>
                  )}
                </div>
                <div className="p-3.5 space-y-1">
                  <p className="text-xs text-[var(--mp-text-primary)] whitespace-pre-line leading-relaxed">
                    {shareMessage}
                  </p>
                </div>
              </div>

              {/* Stable HTTPS URL Field */}
              <div>
                <label
                  htmlFor="public-share-url"
                  className="block text-xs font-semibold text-[var(--mp-text-secondary)] mb-1.5"
                >
                  Stable live URL
                </label>
                <div className="flex flex-col sm:flex-row items-stretch gap-2">
                  <div className="flex-1 min-w-0 flex items-center gap-2 rounded-xl border border-[var(--mp-border)] bg-[var(--mp-surface)] px-3 min-h-[52px]">
                    <Link2 className="w-4 h-4 text-[var(--mp-text-secondary)] shrink-0" />
                    <input
                      id="public-share-url"
                      type="text"
                      readOnly
                      value={publicUrl}
                      onFocus={(e) => e.currentTarget.select()}
                      className="w-full min-w-0 bg-transparent text-base sm:text-xs font-mono-num text-[var(--mp-text-primary)] outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="min-h-[48px] w-full sm:w-auto justify-center px-4 rounded-xl border border-[var(--mp-border)] bg-[var(--mp-surface-alt)] text-xs font-semibold text-[var(--mp-text-primary)] hover:bg-[var(--mp-border)]/70 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                  >
                    {copied ? (
                      <>
                        <Check className="w-4 h-4 text-[var(--mp-accent)]" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
                {shareStatus && (
                  <p role="status" className="text-xs font-medium text-[var(--mp-accent)] mt-1.5">
                    {shareStatus}
                  </p>
                )}
              </div>

              {/* Visibility Toggle */}
              <div className="flex items-center justify-between py-2.5 px-3.5 rounded-xl border border-[var(--mp-border)] bg-[var(--mp-surface)]">
                <div className="flex items-center gap-2.5">
                  <Globe className="w-4 h-4 text-[var(--mp-accent)]" />
                  <div>
                    <p className="text-xs font-semibold text-[var(--mp-text-primary)]">
                      Link access: {match.visibility === 'PUBLIC' ? 'Public' : 'Unlisted'}
                    </p>
                    <p className="text-[11px] text-[var(--mp-text-secondary)]">
                      {match.visibility === 'PUBLIC'
                        ? 'Visible on tournament hub and direct link'
                        : 'Accessible only via this link'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onToggleVisibility}
                  className="min-h-[36px] px-3 rounded-lg text-xs font-semibold text-[var(--mp-accent)] hover:bg-[var(--mp-accent-soft)] transition-colors whitespace-nowrap"
                >
                  Switch
                </button>
              </div>
            </div>

            <div className="mp-sheet-footer px-5 py-4 border-t border-[var(--mp-border)] bg-[var(--mp-surface-alt)]/50 grid grid-cols-1 sm:grid-cols-2 gap-2">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noreferrer"
                className="min-h-[48px] rounded-xl bg-[#128C7E] text-white text-sm font-semibold hover:bg-[#0f7a6d] inline-flex items-center justify-center gap-2 transition-colors"
              >
                <span aria-hidden="true" className="text-lg">◉</span>
                <span>WhatsApp</span>
              </a>
              <button
                type="button"
                onClick={handleNativeShare}
                className="w-full min-h-[48px] rounded-xl bg-[var(--mp-accent)] text-[var(--mp-on-accent)] text-sm font-semibold hover:bg-[var(--mp-accent-hover)] inline-flex items-center justify-center gap-2 transition-colors"
              >
                <Share2 className="w-4 h-4" />
                <span>More apps</span>
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>, document.body);
}
