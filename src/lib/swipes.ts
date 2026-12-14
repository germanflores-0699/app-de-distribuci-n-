/** Reacciones de la sección Descubre. */
export const SWIPE_KINDS = ["LIKE", "SAVE", "PASS"] as const;
export type SwipeKind = (typeof SWIPE_KINDS)[number];

export function isSwipeKind(v: unknown): v is SwipeKind {
  return typeof v === "string" && (SWIPE_KINDS as readonly string[]).includes(v);
}

/** Lo que se queda en "Tus guardados": lo que le interesó y lo que guardó para después. */
export function isKept(kind: string): boolean {
  return kind === "LIKE" || kind === "SAVE";
}

/** Ordena la baraja: primero lo que tiene prueba activa y foto, luego lo más nuevo. Estable para el mismo día. */
export function deckOrder<T extends { id: string; hasTrial: boolean; image: string | null; createdAt: number }>(items: T[], seed: string): T[] {
  const h = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  const score = (p: T) => (p.hasTrial ? 2 : 0) + (p.image ? 1 : 0);
  return [...items].sort((a, b) => score(b) - score(a) || (h(a.id + seed) % 997) - (h(b.id + seed) % 997));
}
