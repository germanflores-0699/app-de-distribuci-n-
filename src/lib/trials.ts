import { splitList } from "./text";

/** Estados de una solicitud de prueba, en el orden en que avanzan. */
export const TRIAL_STATUS: Record<string, string> = {
  REQUESTED: "Por revisar",
  APPROVED: "Aprobada, por enviar",
  SHIPPED: "Enviada",
  RECEIVED: "Recibida",
  REJECTED: "Rechazada",
};

/** A qué estados puede pasar una solicitud desde su estado actual. */
const NEXT: Record<string, string[]> = {
  REQUESTED: ["APPROVED", "REJECTED"],
  APPROVED: ["SHIPPED", "REJECTED"],
  SHIPPED: ["RECEIVED"],
  RECEIVED: [],
  REJECTED: ["APPROVED"],
};

export function nextStatuses(status: string): string[] {
  return NEXT[status] ?? [];
}

export function canMove(from: string, to: string): boolean {
  return nextStatuses(from).includes(to);
}

/** Texto del botón para mover una solicitud a cada estado. */
export const STATUS_ACTION: Record<string, string> = {
  APPROVED: "Aprobar",
  SHIPPED: "Marcar enviada",
  RECEIVED: "Marcar recibida",
  REJECTED: "Rechazar",
};

/**
 * Con una solicitud en estos estados el comercio no puede pedir otra prueba a la misma marca
 * (si ya la recibió, lo que sigue es volver a pedir). Solo una rechazada deja pedir de nuevo.
 */
export const OPEN_STATUSES = ["REQUESTED", "APPROVED", "SHIPPED", "RECEIVED"];

export type Coverage = { shipsNationwide: boolean; shipStates: string };

/** ¿La marca envía a este estado? */
export function shipsTo(brand: Coverage, state: string | null | undefined): boolean {
  if (brand.shipsNationwide) return true;
  return Boolean(state) && splitList(brand.shipStates).includes(state as string);
}

export function coverageLabel(brand: Coverage): string {
  if (brand.shipsNationwide) return "Toda la República";
  const states = splitList(brand.shipStates);
  return states.length ? states.join(", ") : "Sin estados elegidos";
}

export type OfferUnits = { unit?: string; packSize?: number | null; freeUnits: number; consignmentUnits: number };

/** "12 piezas", "1 paquete de 6 piezas"... */
export function quantityLabel(n: number, o: Pick<OfferUnits, "unit" | "packSize">): string {
  if (o.unit === "PACK") {
    const packs = `${n} ${n === 1 ? "paquete" : "paquetes"}`;
    return o.packSize ? `${packs} de ${o.packSize} piezas` : packs;
  }
  return `${n} ${n === 1 ? "pieza" : "piezas"}`;
}

/** Resumen corto de la oferta: "12 piezas de regalo + 12 piezas a consignación". */
export function offerSummary(o: OfferUnits): string {
  const parts = [];
  if (o.freeUnits > 0) parts.push(`${quantityLabel(o.freeUnits, o)} de regalo`);
  if (o.consignmentUnits > 0) parts.push(`${quantityLabel(o.consignmentUnits, o)} a consignación`);
  return parts.join(" + ");
}

/** CSV para la paquetería o para Excel. */
export function toCsv(rows: Record<string, string | number | null | undefined>[], headers: Record<string, string>): string {
  const esc = (v: unknown) => {
    let s = v == null ? "" : String(v);
    if (/^[=+\-@]/.test(s)) s = `'${s}`; // evita fórmulas al abrir en Excel
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const keys = Object.keys(headers);
  return [keys.map((k) => esc(headers[k])).join(","), ...rows.map((r) => keys.map((k) => esc(r[k])).join(","))].join("\n");
}

/** Link de WhatsApp con mensaje listo (solo números de México). */
export function whatsappLink(phone: string | null | undefined, text: string): string | null {
  const digits = (phone ?? "").replace(/\D/g, "");
  const national =
    digits.startsWith("521") && digits.length === 13
      ? digits.slice(3)
      : digits.startsWith("52") && digits.length === 12
        ? digits.slice(2)
        : digits;
  if (national.length !== 10) return null;
  return `https://wa.me/52${national}?text=${encodeURIComponent(text)}`;
}

/** Frase completa para la marca: "Cada negocio recibe 12 piezas: 6 de regalo y 6 a consignación." */
export function offerSentence(o: OfferUnits): string {
  const total = o.freeUnits + o.consignmentUnits;
  if (total === 0) return "Pon cuántas piezas mandas de regalo o a consignación.";
  const totalPieces = o.unit === "PACK" && o.packSize ? total * o.packSize : null;
  const head = `Cada negocio recibe ${quantityLabel(total, o)}${totalPieces ? ` (${totalPieces} piezas en total)` : ""}`;
  const parts = [];
  if (o.freeUnits > 0) parts.push(`${o.freeUnits} de regalo`);
  if (o.consignmentUnits > 0) parts.push(`${o.consignmentUnits} a consignación`);
  return `${head}: ${parts.join(" y ")}.`;
}
