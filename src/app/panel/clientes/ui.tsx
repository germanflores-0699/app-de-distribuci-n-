import { STAGES, type Stage } from "@/lib/customers";

export const STAGE_BADGE: Record<Stage, string> = {
  ACTIVE: "bg-emerald-400/15 text-emerald-300",
  LEAD: "bg-sky-400/15 text-sky-300",
  INACTIVE: "bg-line text-muted",
};

export function StageBadge({ stage, isNew }: { stage: Stage; isNew?: boolean }) {
  return (
    <span className="inline-flex flex-wrap gap-1">
      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${STAGE_BADGE[stage]}`}>{STAGES[stage]}</span>
      {isNew && <span className="rounded-full bg-amber-400/15 px-2 py-0.5 text-xs font-semibold text-amber-300">Nuevo</span>}
    </span>
  );
}

export function CardBadge({ card, expired }: { card: string | null; expired?: boolean }) {
  if (!card) return <span className="text-muted">—</span>;
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap ${expired ? "text-red-300" : ""}`}>
      <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="5" width="20" height="14" rx="2" /><path d="M2 10h20" /></svg>
      {card}{expired ? " · vencida" : ""}
    </span>
  );
}
