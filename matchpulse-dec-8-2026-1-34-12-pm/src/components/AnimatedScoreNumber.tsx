import { AnimatePresence, motion } from 'motion/react';

interface AnimatedScoreNumberProps {
  value: string;
  className?: string;
}

export function AnimatedScoreNumber({ value, className = '' }: AnimatedScoreNumberProps) {
  return (
    <span className={`inline-flex overflow-hidden align-baseline tabular-nums ${className}`}>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={value}
          initial={{ y: 14, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -14, opacity: 0 }}
          transition={{ duration: 0.17, ease: [0.16, 1, 0.3, 1] }}
          className="inline-block"
        >
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}
