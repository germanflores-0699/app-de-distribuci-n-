/**
 * Cobro de Mu9 a las marcas: suscripción mensual + un porcentaje de cada recompra entregada
 * (la prueba gratis no paga comisión). Como en Uber o Rappi, la comisión la paga la marca.
 *
 * Montos decididos por Germán: $300 al mes (18 dic 2026, antes $499) y 8% por recompra. Se pueden cambiar
 * sin tocar código con MU9_COMMISSION_PCT y MU9_SUBSCRIPTION_MXN. Una marca puede tener su propio % (Organization.commissionPct).
 */
export const DEFAULT_COMMISSION_PCT = envNumber("MU9_COMMISSION_PCT", 8);
export const SUBSCRIPTION_MXN = envNumber("MU9_SUBSCRIPTION_MXN", 300);

function envNumber(name: string, fallback: number): number {
  const n = Number(process.env[name]);
  return process.env[name] && Number.isFinite(n) && n >= 0 ? n : fallback;
}

export function commissionPctFor(org: { commissionPct?: number | null }): number {
  return org.commissionPct ?? DEFAULT_COMMISSION_PCT;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Comisión de una pieza: el % sobre su precio (ej. 8% de $40 = $3.20). */
export function perPieceCommission(unitPriceMxn: number, pct: number): number {
  return round2((unitPriceMxn * pct) / 100);
}

/** Venta y comisión de una recompra: la comisión se saca de cada pieza y se multiplica por las piezas. */
export function saleOf(units: number, unitPriceMxn: number, pct: number) {
  const totalMxn = round2(units * unitPriceMxn);
  return { unitPriceMxn, totalMxn, commissionPct: pct, commissionMxn: round2(perPieceCommission(unitPriceMxn, pct) * units) };
}

export function mxn(n: number): string {
  return n.toLocaleString("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: n % 1 ? 2 : 0 });
}

/** "2026-12" para agrupar por mes. */
export function monthKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function monthRange(key: string): { start: Date; end: Date } {
  const [y, m] = key.split("-").map(Number);
  return { start: new Date(y, m - 1, 1), end: new Date(y, m, 1) };
}

export function monthLabel(key: string): string {
  const { start } = monthRange(key);
  const s = start.toLocaleDateString("es-MX", { month: "long", year: "numeric" });
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function isMonthKey(s: string | undefined): s is string {
  return Boolean(s && /^\d{4}-(0[1-9]|1[0-2])$/.test(s));
}

type Sale = { totalMxn: number | null; commissionMxn: number | null };

/** Lo que la marca le debe a Mu9 en un mes: suscripción + comisiones. */
export function statement(sales: Sale[], subscriptionMxn = SUBSCRIPTION_MXN) {
  const salesMxn = round2(sales.reduce((n, s) => n + (s.totalMxn ?? 0), 0));
  const commissionMxn = round2(sales.reduce((n, s) => n + (s.commissionMxn ?? 0), 0));
  return { orders: sales.length, salesMxn, commissionMxn, subscriptionMxn, totalMxn: round2(commissionMxn + subscriptionMxn) };
}

/** Precio por pieza válido (de 0.01 a 100 mil pesos) o null. */
export function parsePrice(v: FormDataEntryValue | null | undefined): number | null {
  const n = Number(String(v ?? "").replace(/[$,\s]/g, ""));
  return Number.isFinite(n) && n > 0 && n <= 100000 ? round2(n) : null;
}
