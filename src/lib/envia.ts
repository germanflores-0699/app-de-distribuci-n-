import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Envia.com: un solo proveedor para cotizar, comprar y rastrear guías de DHL, Estafeta, FedEx y
 * Paquetexpress, sin contrato con cada una. Documentación: https://docs.envia.com
 *
 * - ENVIA_TOKEN: llave de la cuenta de Mu9 (se compra con el saldo prepagado de esa cuenta).
 * - ENVIA_MODE=live: guías reales. Cualquier otro valor usa el ambiente de prueba de Envia, que no
 *   cobra ni sirve para enviar. Las llaves de prueba y las reales son distintas.
 */
export const enviaEnabled = () => Boolean(process.env.ENVIA_TOKEN);
export const enviaLive = () => process.env.ENVIA_MODE === "live";

function apiBase(): string {
  // ENVIA_API_BASE solo sirve para pruebas locales contra un simulador (ej. http://localhost:12112).
  if (process.env.ENVIA_API_BASE && !process.env.VERCEL) return process.env.ENVIA_API_BASE.replace(/\/$/, "");
  return enviaLive() ? "https://api.envia.com" : "https://api-test.envia.com";
}

/** `uncertain`: no sabemos si Envia alcanzó a hacer lo que se le pidió (se cortó la conexión). */
export class EnviaError extends Error {
  constructor(message: string, readonly code: string | null = null, readonly uncertain = false) {
    super(message);
    this.name = "EnviaError";
  }
}

async function call<T>(path: string, body: unknown, timeoutMs: number): Promise<T[]> {
  let res: Response;
  let raw: string;
  try {
    res = await fetch(`${apiBase()}${path}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.ENVIA_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
    });
    raw = await res.text();
  } catch {
    throw new EnviaError("La paquetería no contestó a tiempo.", null, true);
  }
  if (res.status === 401) throw new EnviaError("La llave de Envia.com no es válida para este ambiente.", "401");
  let json: { meta?: string; data?: unknown; error?: { code?: unknown; message?: unknown; description?: unknown } };
  try {
    json = JSON.parse(raw);
  } catch {
    throw new EnviaError("La paquetería contestó algo que no se entiende.", String(res.status), true);
  }
  // Envia contesta 200 aunque falle: el error viene en `meta`.
  if (json.meta === "error" || json.error) {
    const e = json.error ?? {};
    const text = [e.message, e.description].find((x) => typeof x === "string" && x) as string | undefined;
    throw new EnviaError(text ?? "La paquetería rechazó el envío.", e.code == null ? null : String(e.code));
  }
  if (!res.ok || !Array.isArray(json.data)) throw new EnviaError("La paquetería tuvo un problema.", String(res.status), true);
  return json.data as T[];
}

export type EnviaAddress = {
  name: string; company?: string; email?: string; phone: string; phone_code: "MX";
  street: string; number: string; district: string; city: string; state: string; country: "MX"; postalCode: string; reference?: string;
};
export type EnviaPackage = {
  type: "box"; content: string; amount: 1; weight: number; weightUnit: "KG"; lengthUnit: "CM"; declaredValue: number;
  dimensions: { length: number; width: number; height: number };
};
export type Shipment = { origin: EnviaAddress; destination: EnviaAddress; packages: EnviaPackage[] };

export type RateRow = { service: string; serviceDescription?: string; deliveryEstimate?: string; dropOff?: number; totalPrice: number | string; currency?: string };
export type LabelRow = { shipmentId?: number | string; trackingNumber?: string; label?: string; totalPrice?: number | string; currency?: string };
export type TrackRow = {
  trackingNumber: string; status: string;
  eventHistory?: { event?: string; description?: string; location?: string; date?: string }[];
};
export type CancelRow = { balanceReturned?: number | boolean; refundedAmount?: number | string };

export function rate(s: Shipment, carrier: string): Promise<RateRow[]> {
  return call("/ship/rate/", { ...s, shipment: { type: 1, carrier }, settings: { currency: "MXN" } }, 20_000);
}

/** Compra la guía: descuenta saldo. No reintentar si falla con `uncertain`, porque podría comprar dos. */
export async function generate(s: Shipment, carrier: string, service: string, reference: string): Promise<LabelRow> {
  const body = {
    ...s,
    shipment: { type: 1, carrier, service, orderReference: reference },
    settings: { currency: "MXN", printFormat: "PDF", printSize: "PAPER_4X6", comments: reference },
  };
  const [row] = await call<LabelRow>("/ship/generate/", body, 45_000);
  if (!row?.trackingNumber) throw new EnviaError("La paquetería no regresó el número de guía.", null, true);
  return row;
}

export function track(trackingNumbers: string[], timeoutMs = 8_000): Promise<TrackRow[]> {
  return call("/ship/generaltrack/", { trackingNumbers }, timeoutMs);
}

export async function cancel(carrier: string, trackingNumber: string): Promise<CancelRow> {
  const [row] = await call<CancelRow>("/ship/cancel/", { carrier, trackingNumber }, 30_000);
  return row ?? {};
}

/**
 * Firma de los avisos de Envia (webhook tipo 3): HMAC-SHA256 de "<timestamp>.<evento>.<cuerpo>" con el
 * secreto del webhook. Los reintentos conservan el timestamp y duran minutos; se acepta hasta una hora.
 */
export function validSignature(secret: string, h: { timestamp: string; event: string; signature: string }, body: string, now = Date.now()): boolean {
  const ts = Number(h.timestamp);
  if (!secret || !Number.isFinite(ts) || Math.abs(now - ts) > 3600_000) return false;
  const expected = Buffer.from(`v1=${createHmac("sha256", secret).update(`${h.timestamp}.${h.event}.${body}`).digest("hex")}`);
  const got = Buffer.from(h.signature);
  return expected.length === got.length && timingSafeEqual(expected, got);
}
