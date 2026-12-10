import Link from "next/link";
import { STAGES, STAGE_LABEL, type Stage } from "@/lib/tracking";

/** Pasos del envío (Preparando → Enviado → En camino → En reparto → Entregado), como en DHL. */
export function TrackingSteps({ stage, compact = false }: { stage: Stage | null; compact?: boolean }) {
  const at = stage ? STAGES.indexOf(stage) : -1;
  return (
    <ol className="flex items-start">
      {STAGES.map((s, i) => (
        <li key={s} className="relative flex flex-1 flex-col items-center gap-1.5 text-center">
          {i > 0 && <span className={`absolute top-[9px] right-1/2 h-0.5 w-full ${i <= at ? "bg-brand-500" : "bg-line"}`} />}
          <span className={`relative z-10 flex h-5 w-5 items-center justify-center rounded-full ring-4 ring-surface ${
            i < at ? "bg-brand-500" : i === at ? (s === "DELIVERED" ? "bg-emerald-400" : "bg-brand-400 shadow-[0_0_0_4px_rgb(61_134_255/0.3)]") : "bg-line"}`}>
            {i < at || (i === at && s === "DELIVERED") ? (
              <svg viewBox="0 0 24 24" className="h-3 w-3 text-white" fill="none" stroke="currentColor" strokeWidth={3.5}><path d="m5 12 5 5 9-10" /></svg>
            ) : null}
          </span>
          {!compact && (
            <span className={`text-[11px] leading-tight font-semibold sm:text-xs ${i === at ? "text-ink" : "text-muted"}`}>{STAGE_LABEL[s]}</span>
          )}
        </li>
      ))}
    </ol>
  );
}

export function TrackLink({ code, className = "btn-secondary btn-sm" }: { code: string; className?: string }) {
  return <Link href={`/rastreo/${code}`} className={className}>Ver rastreo</Link>;
}
