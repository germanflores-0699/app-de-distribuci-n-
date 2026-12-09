import type { OfferUnits } from "./trials";

/** Piezas totales de una prueba (regalo + consignación), convirtiendo paquetes a piezas. */
export function offerPieces(o: OfferUnits): number {
  const perUnit = o.unit === "PACK" ? Math.max(1, o.packSize ?? 1) : 1;
  return (o.freeUnits + o.consignmentUnits) * perUnit;
}

/** Cómo le está yendo al producto en un negocio, del mejor al peor caso. */
export const RESULT = {
  REORDERED: { label: "Volvió a pedir", tone: "bg-brand-700/25 text-brand-200", rank: 0 },
  MOVING: { label: "Se mueve", tone: "bg-emerald-100 text-emerald-900", rank: 1 },
  SLOW: { label: "Lento", tone: "bg-amber-100 text-amber-900", rank: 2 },
  NOT_MOVING: { label: "No se mueve", tone: "bg-red-100 text-red-900", rank: 3 },
  ASK: { label: "Pide su reporte", tone: "bg-stone-200 text-stone-800", rank: 4 },
  NEW: { label: "Recién recibida", tone: "bg-stone-100 text-stone-600", rank: 5 },
} as const;

export type ResultKey = keyof typeof RESULT;

export type TrialPerf = {
  sentUnits: number;
  soldUnits: number | null;
  receivedAt: Date | null;
  reorders: number;
};

const DAY = 86400_000;
/** Días sin reporte de ventas antes de pedírselo al negocio. */
export const ASK_AFTER_DAYS = 14;
/** Días con 0 piezas vendidas para decir que no se mueve. */
export const NOT_MOVING_AFTER_DAYS = 30;

export function daysSince(date: Date | null, now = new Date()): number {
  return date ? Math.floor((now.getTime() - date.getTime()) / DAY) : 0;
}

/** Porcentaje vendido de la prueba (0 a 100), o null si no hay reporte. */
export function sellThrough(t: Pick<TrialPerf, "sentUnits" | "soldUnits">): number | null {
  if (t.soldUnits == null || t.sentUnits <= 0) return null;
  return Math.min(100, Math.round((t.soldUnits / t.sentUnits) * 100));
}

/**
 * Clasifica una prueba ya recibida:
 * - volvió a pedir > vendió la mitad o más > vendió algo > no vendió nada en 30 días.
 * - Sin reporte: "recién recibida" las primeras 2 semanas, luego "pide su reporte".
 */
export function classify(t: TrialPerf, now = new Date()): ResultKey {
  if (t.reorders > 0) return "REORDERED";
  const days = daysSince(t.receivedAt, now);
  const pct = sellThrough(t);
  if (pct == null) return days >= ASK_AFTER_DAYS ? "ASK" : "NEW";
  if (pct >= 50) return "MOVING";
  if (pct > 0) return "SLOW";
  return days >= NOT_MOVING_AFTER_DAYS ? "NOT_MOVING" : "SLOW";
}

export type Summary = {
  received: number;
  reported: number;
  sent: number;
  sold: number;
  sellThrough: number | null; // % vendido entre los que reportaron
  reordered: number;
  reorderRate: number | null; // % de negocios que volvieron a pedir
};

export function summarize(trials: TrialPerf[]): Summary {
  const reported = trials.filter((t) => t.soldUnits != null);
  const sent = reported.reduce((n, t) => n + t.sentUnits, 0);
  const sold = reported.reduce((n, t) => n + (t.soldUnits ?? 0), 0);
  const reordered = trials.filter((t) => t.reorders > 0).length;
  return {
    received: trials.length,
    reported: reported.length,
    sent,
    sold,
    sellThrough: sent > 0 ? Math.round((sold / sent) * 100) : null,
    reordered,
    reorderRate: trials.length ? Math.round((reordered / trials.length) * 100) : null,
  };
}

/** Resumen por grupo (estado, tipo de negocio...), ordenado del grupo que mejor vende al peor. */
export function summarizeBy<T extends TrialPerf>(trials: T[], key: (t: T) => string) {
  const groups = new Map<string, T[]>();
  for (const t of trials) groups.set(key(t), [...(groups.get(key(t)) ?? []), t]);
  return [...groups.entries()]
    .map(([name, list]) => ({ name, ...summarize(list) }))
    .sort((a, b) => (b.reorderRate ?? -1) - (a.reorderRate ?? -1) || (b.sellThrough ?? -1) - (a.sellThrough ?? -1));
}
