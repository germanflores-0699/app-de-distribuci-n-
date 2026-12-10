import { locate } from "./geo";

/** Paqueterías. Las que tienen `url` abren su propia página de rastreo con la guía. */
export const CARRIERS: Record<string, { name: string; url?: (guia: string) => string }> = {
  DHL: { name: "DHL", url: (g) => `https://www.dhl.com/mx-es/home/rastreo.html?tracking-id=${encodeURIComponent(g)}&submit=1` },
  FEDEX: { name: "FedEx", url: (g) => `https://www.fedex.com/fedextrack/?trknbr=${encodeURIComponent(g)}` },
  ESTAFETA: { name: "Estafeta" },
  PAQUETEXPRESS: { name: "Paquetexpress" },
  "99MINUTOS": { name: "99 Minutos" },
  OWN: { name: "Entrega propia" },
  OTHER: { name: "Otra paquetería" },
};

export function carrierLink(carrier: string | null | undefined, guia: string | null | undefined): string | null {
  if (!carrier || !guia) return null;
  return CARRIERS[carrier]?.url?.(guia) ?? null;
}

/** Etapas de un envío, en orden, como en el rastreo de una paquetería. */
export const STAGES = ["PREPARING", "SHIPPED", "IN_TRANSIT", "OUT_FOR_DELIVERY", "DELIVERED"] as const;
export type Stage = (typeof STAGES)[number];

export const STAGE_LABEL: Record<Stage, string> = {
  PREPARING: "Preparando",
  SHIPPED: "Enviado",
  IN_TRANSIT: "En camino",
  OUT_FOR_DELIVERY: "En reparto",
  DELIVERED: "Entregado",
};

/** Lo que dice la línea de tiempo cuando la marca no escribe nota. */
export const STAGE_TEXT: Record<Stage, string> = {
  PREPARING: "La marca aprobó la prueba y está preparando el paquete",
  SHIPPED: "El paquete salió",
  IN_TRANSIT: "El paquete va en camino",
  OUT_FOR_DELIVERY: "El paquete salió a reparto, llega hoy",
  DELIVERED: "Entregado",
};

/** Actualizaciones que la marca puede agregar a mano mientras el paquete viaja. */
export const MANUAL_STAGES: Stage[] = ["IN_TRANSIT", "OUT_FOR_DELIVERY"];

export function isStage(s: string): s is Stage {
  return (STAGES as readonly string[]).includes(s);
}

type EventLike = { stage: string; createdAt: Date };

/**
 * Etapa actual de una prueba: sale del estado de la solicitud y de la última actualización.
 * Devuelve null si todavía no la aprueban (o si la rechazaron).
 */
export function currentStage(status: string, events: EventLike[]): Stage | null {
  if (status === "RECEIVED") return "DELIVERED";
  if (status === "APPROVED") return "PREPARING";
  if (status !== "SHIPPED") return null;
  const best = events.map((e) => STAGES.indexOf(e.stage as Stage)).filter((i) => i >= 0 && i < 4);
  return STAGES[Math.max(1, ...best)];
}

/** 0 a 100: qué tanto avanzó el envío, para la barra de progreso. */
export function stageProgress(stage: Stage | null): number {
  return stage ? Math.round((STAGES.indexOf(stage) / (STAGES.length - 1)) * 100) : 0;
}

export type LatLng = { lat: number; lng: number };
type Located = { lat?: number | null; lng?: number | null; city?: string | null; state?: string | null };

/** Coordenadas de algo con lat/lng o, si no tiene, de su ciudad o estado. */
export function pointOf(x: Located | null | undefined): LatLng | null {
  if (!x) return null;
  if (x.lat != null && x.lng != null) return { lat: x.lat, lng: x.lng };
  if (x.city || x.state) return locate(x.city ?? "", x.state ?? "");
  return null;
}

/**
 * Recorrido del paquete: de la marca, por cada actualización con lugar, hasta el negocio si ya llegó.
 * El último punto es donde va el paquete ahora.
 */
export function routeOf(origin: LatLng, destination: LatLng, stage: Stage | null, events: (EventLike & Located)[]): LatLng[] {
  const path: LatLng[] = [origin];
  const sorted = [...events].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  for (const e of sorted) {
    if (e.stage === "PREPARING" || e.stage === "SHIPPED") continue; // salen del origen
    const p = e.stage === "DELIVERED" ? destination : pointOf(e);
    if (p && (p.lat !== path.at(-1)!.lat || p.lng !== path.at(-1)!.lng)) path.push(p);
  }
  if (stage === "DELIVERED" && (path.at(-1)!.lat !== destination.lat || path.at(-1)!.lng !== destination.lng)) path.push(destination);
  return path;
}

/** Número de rastreo corto para mostrar: MU9-ABCD1234. */
export function trackingLabel(code: string): string {
  return `MU9-${code.slice(-8).toUpperCase()}`;
}

type TrialForMap = {
  id: string;
  trackingCode: string;
  status: string;
  city: string;
  state: string;
  shop: { name: string };
  events: (EventLike & Located)[];
};

/** Datos de una prueba para dibujarla en el mapa de envíos (null si aún no se aprueba). */
export function toMapShipment(t: TrialForMap, origin: LatLng) {
  const stage = currentStage(t.status, t.events);
  if (!stage) return null;
  const destination = locate(t.city, t.state);
  return {
    id: t.id,
    name: t.shop.name,
    city: t.city,
    stage,
    stageLabel: STAGE_LABEL[stage],
    delivered: stage === "DELIVERED",
    destination,
    path: stage === "PREPARING" ? [origin] : routeOf(origin, destination, stage, t.events),
    href: `/rastreo/${t.trackingCode}`,
  };
}
