import type { BallChip } from "@/lib/domain/types";

export function Balls({ chips, label = "Recent balls" }: { chips: BallChip[]; label?: string }) {
  if (chips.length === 0) return <p className="muted small">No balls yet</p>;
  return (
    <div className="balls" aria-label={label}>
      {chips.map((chip) => (
        <span key={chip.id} className={`chip ${chip.kind}`} title={chip.accessibleLabel} aria-label={chip.accessibleLabel}>
          {chip.label}
        </span>
      ))}
    </div>
  );
}
