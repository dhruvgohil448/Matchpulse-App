import { motion } from 'motion/react';
import type { BallChipView } from '../domain/types';

interface BallChipProps {
  ball: BallChipView;
  size?: 'sm' | 'md';
  onHero?: boolean;
  onClick?: () => void;
  animateEntrance?: boolean;
}

const TONE_CLASSES: Record<BallChipView['tone'], string> = {
  dot: 'bg-[var(--mp-surface-alt)] text-[var(--mp-text-secondary)] border-[var(--mp-border)]',
  run: 'bg-[var(--mp-surface)] text-[var(--mp-text-primary)] border-[var(--mp-border)]',
  four: 'bg-[var(--mp-accent)] text-[var(--mp-on-accent)] border-transparent font-bold',
  six: 'bg-[var(--mp-six)] text-white border-transparent font-bold',
  wicket: 'bg-[var(--mp-danger)] text-white border-transparent font-bold',
  extra: 'bg-[var(--mp-warning-soft)] text-[var(--mp-warning)] border-[var(--mp-warning)]/30 font-semibold',
};

const HERO_TONE_CLASSES: Record<BallChipView['tone'], string> = {
  dot: 'bg-white/12 text-[#F6FFF9]/85 border-white/20',
  run: 'bg-white text-[#101B17] border-transparent font-semibold',
  four: 'bg-[var(--mp-accent)] text-white border-transparent font-bold',
  six: 'bg-[#8F7BF5] text-white border-transparent font-bold',
  wicket: 'bg-[#E5484D] text-white border-transparent font-bold',
  extra: 'bg-[#F8BE64] text-[#241604] border-transparent font-bold',
};

export function BallChip({
  ball,
  size = 'md',
  onHero = false,
  onClick,
  animateEntrance = true,
}: BallChipProps) {
  const sizeClass =
    size === 'sm'
      ? 'min-w-[30px] h-[30px] px-1.5 text-[11px]'
      : 'min-w-[38px] h-[38px] px-2 text-xs';

  const toneClass = onHero ? HERO_TONE_CLASSES[ball.tone] : TONE_CLASSES[ball.tone];

  const baseClass = `relative inline-flex items-center justify-center rounded-full border font-mono-num tracking-tight select-none transition-colors ${sizeClass} ${toneClass} ${
    onClick ? 'cursor-pointer hover:brightness-95 active:scale-95' : ''
  }`;

  if (onClick) {
    return (
      <motion.button
        type="button"
        onClick={onClick}
        aria-label={`${ball.accessibleLabel} — click to edit`}
        title={ball.commentary}
        initial={animateEntrance ? { opacity: 0, scale: 0.72, y: 5 } : false}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 460, damping: 28 }}
        className={baseClass}
      >
        <span>{ball.chip}</span>
        {ball.isEdited && (
          <span
            aria-label="Edited delivery"
            className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-[var(--mp-info)] ring-2 ring-[var(--mp-surface)]"
          />
        )}
      </motion.button>
    );
  }

  return (
    <motion.span
      aria-label={ball.accessibleLabel}
      title={ball.commentary}
      initial={animateEntrance ? { opacity: 0, scale: 0.72, y: 5 } : false}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 460, damping: 28 }}
      className={baseClass}
    >
      <span>{ball.chip}</span>
      {ball.isEdited && (
        <span
          aria-label="Edited delivery"
          className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-[var(--mp-info)] ring-2 ring-[var(--mp-surface)]"
        />
      )}
    </motion.span>
  );
}
