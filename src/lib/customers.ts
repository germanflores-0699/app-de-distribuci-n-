import type { Prisma } from "@prisma/client";
import { db } from "./db";

/**
 * Base de clientes de cada marca, como la de Stripe. Junta en un solo lugar a todos los negocios
 * que tienen que ver con la marca:
 * - los que se registraron con su link (LINK),
 * - los que le pidieron prueba (TRIAL),
 * - los comercios del directorio que dijeron que les interesa (CONTACT),
 * - los negocios que dieron "me interesa" a uno de sus productos en Descubre (DESCUBRE),
 * - y los que la marca agrega a mano (MANUAL), por ejemplo los que ya le compraban antes de Mu9.
 *
 * Etapa de cada cliente (la marca la puede fijar a mano):
 * - Activo: le compró (recompra entregada) en los últimos 90 días, o recibió su prueba hace menos de 45.
 * - Interesado: todavía no recibe producto (pidió la prueba, se registró o dijo que le interesa).
 * - Inactivo: ya fue cliente, pero no ha vuelto a pedir.
 * "Nuevo" es aparte: llegó en los últimos 30 días, sea interesado o cliente.
 */
export type Stage = "ACTIVE" | "LEAD" | "INACTIVE";

export const STAGES: Record<Stage, string> = { ACTIVE: "Activo", LEAD: "Interesado", INACTIVE: "Inactivo" };
export const SOURCES: Record<string, string> = {
  MANUAL: "Lo agregaste tú",
  LINK: "Se registró con tu link",
  TRIAL: "Pidió tu prueba",
  CONTACT: "Le interesa (directorio)",
  DESCUBRE: "Le dio “me interesa” en Descubre",
};

const DAY = 24 * 60 * 60 * 1000;
export const ACTIVE_DAYS = 90;
export const TRIAL_ACTIVE_DAYS = 45;
export const NEW_DAYS = 30;

export const isStage = (s: unknown): s is Stage => s === "ACTIVE" || s === "LEAD" || s === "INACTIVE";

export function stageOf(
  c: { stage?: string | null; lastOrderAt?: Date | null; trialReceivedAt?: Date | null },
  now = new Date(),
): Stage {
  if (isStage(c.stage)) return c.stage;
  const ago = (d: Date) => (now.getTime() - d.getTime()) / DAY;
  if (c.lastOrderAt && ago(c.lastOrderAt) <= ACTIVE_DAYS) return "ACTIVE";
  if (c.trialReceivedAt && ago(c.trialReceivedAt) <= TRIAL_ACTIVE_DAYS) return "ACTIVE";
  if (c.lastOrderAt || c.trialReceivedAt) return "INACTIVE";
  return "LEAD";
}

export const isNew = (since: Date, now = new Date()) => now.getTime() - since.getTime() <= NEW_DAYS * DAY;

/** Tarjeta vencida: Stripe da mes y año; vence al terminar ese mes. */
export function cardExpired(month: number | null | undefined, year: number | null | undefined, now = new Date()): boolean {
  if (!month || !year) return false;
  return now >= new Date(year, month, 1);
}

export const CARD_BRANDS: Record<string, string> = {
  visa: "Visa", mastercard: "Mastercard", amex: "American Express", carnet: "Carnet", discover: "Discover",
};
export const cardLabel = (c: { cardBrand?: string | null; cardLast4?: string | null }) =>
  c.cardLast4 ? `${CARD_BRANDS[c.cardBrand ?? ""] ?? "Tarjeta"} •••• ${c.cardLast4}` : null;

/** Filtros de la lista: pestañas como en Stripe. */
export const TABS = {
  todos: "Todos",
  activos: "Activos",
  nuevos: "Nuevos",
  interesados: "Interesados",
  inactivos: "Inactivos",
  tarjeta: "Con tarjeta",
} as const;
export type Tab = keyof typeof TABS;
export const isTab = (s: unknown): s is Tab => typeof s === "string" && s in TABS;

export type CustomerRow = {
  id: string;
  name: string;
  contactName: string | null;
  email: string | null;
  phone: string | null;
  city: string | null;
  state: string | null;
  source: string;
  since: Date;
  stage: Stage;
  isNew: boolean;
  orders: number;
  spentMxn: number;
  lastOrderAt: Date | null;
  trialStatus: string | null;
  card: string | null;
  cardExpired: boolean;
};

export function inTab(r: CustomerRow, tab: Tab): boolean {
  switch (tab) {
    case "activos": return r.stage === "ACTIVE";
    case "nuevos": return r.isNew;
    case "interesados": return r.stage === "LEAD";
    case "inactivos": return r.stage === "INACTIVE";
    case "tarjeta": return !!r.card;
    default: return true;
  }
}

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function matches(r: CustomerRow, q: string): boolean {
  const needle = norm(q.trim());
  if (!needle) return true;
  return [r.name, r.contactName, r.email, r.phone, r.city, r.state].some((v) => v && norm(v).includes(needle));
}

export function summarize(rows: CustomerRow[]) {
  const count = (tab: Tab) => rows.filter((r) => inTab(r, tab)).length;
  return {
    todos: rows.length,
    activos: count("activos"),
    nuevos: count("nuevos"),
    interesados: count("interesados"),
    inactivos: count("inactivos"),
    tarjeta: count("tarjeta"),
    spentMxn: Math.round(rows.reduce((n, r) => n + r.spentMxn, 0) * 100) / 100,
  } satisfies Record<Tab, number> & { spentMxn: number };
}

/**
 * Crea los clientes que salen de Mu9 y todavía no están en la base de la marca. Se llama al abrir
 * la lista; solo escribe cuando hay alguno nuevo. La fecha de alta es la real (cuando pidió la
 * prueba, se registró o respondió), no la de hoy, para que "Nuevos" sea cierto.
 */
export async function syncCustomers(brandId: string): Promise<number> {
  const [existing, trials, invited, interested, liked] = await Promise.all([
    db.customer.findMany({ where: { brandId }, select: { shopId: true, placeId: true } }),
    db.trialRequest.findMany({
      where: { brandId },
      orderBy: { createdAt: "asc" },
      select: { shopId: true, createdAt: true, contactName: true, email: true, phone: true, city: true, state: true, shop: { select: { name: true } } },
    }),
    db.organization.findMany({
      where: { invitedById: brandId, kind: "SHOP" },
      select: { id: true, name: true, city: true, state: true, phone: true, createdAt: true, users: { select: { name: true, email: true }, take: 1, orderBy: { createdAt: "asc" } } },
    }),
    db.contactRequest.findMany({
      where: { brandId, status: "INTERESTED" },
      select: { placeId: true, answeredAt: true, createdAt: true, place: { select: { name: true, city: true, state: true, phone: true, email: true, claimedBy: { select: { id: true } } } } },
    }),
    db.productSwipe.findMany({
      where: { kind: "LIKE", product: { organizationId: brandId }, organization: { kind: "SHOP" } },
      orderBy: { createdAt: "asc" },
      select: {
        createdAt: true,
        organization: { select: { id: true, name: true, city: true, state: true, phone: true, users: { select: { name: true, email: true }, take: 1, orderBy: { createdAt: "asc" } } } },
      },
    }),
  ]);
  const shops = new Set(existing.map((c) => c.shopId).filter(Boolean));
  const places = new Set(existing.map((c) => c.placeId).filter(Boolean));
  const rows: Prisma.CustomerCreateManyInput[] = [];

  for (const t of trials) {
    if (shops.has(t.shopId)) continue;
    shops.add(t.shopId);
    rows.push({
      brandId, shopId: t.shopId, source: "TRIAL", name: t.shop.name, contactName: t.contactName,
      email: t.email.toLowerCase() || null, phone: t.phone || null, city: t.city, state: t.state, createdAt: t.createdAt,
    });
  }
  for (const s of invited) {
    if (shops.has(s.id)) continue;
    shops.add(s.id);
    const u = s.users[0];
    rows.push({
      brandId, shopId: s.id, source: "LINK", name: s.name, contactName: u?.name ?? null,
      email: u?.email.toLowerCase() ?? null, phone: s.phone, city: s.city, state: s.state, createdAt: s.createdAt,
    });
  }
  for (const { organization: s, createdAt } of liked) {
    if (shops.has(s.id)) continue;
    shops.add(s.id);
    const u = s.users[0];
    rows.push({
      brandId, shopId: s.id, source: "DESCUBRE", name: s.name, contactName: u?.name ?? null,
      email: u?.email.toLowerCase() ?? null, phone: s.phone, city: s.city, state: s.state, createdAt,
    });
  }
  for (const c of interested) {
    // Si el comercio ya tiene cuenta y ya es cliente, no se repite
    if (places.has(c.placeId) || (c.place.claimedBy && shops.has(c.place.claimedBy.id))) continue;
    places.add(c.placeId);
    rows.push({
      brandId, placeId: c.placeId, source: "CONTACT", name: c.place.name, email: c.place.email?.toLowerCase() || null,
      phone: c.place.phone, city: c.place.city, state: c.place.state, createdAt: c.answeredAt ?? c.createdAt,
    });
  }
  if (rows.length === 0) return 0;
  const { count } = await db.customer.createMany({ data: rows, skipDuplicates: true });
  return count;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Todos los clientes de la marca con lo que ha comprado cada uno. */
export async function loadCustomers(brandId: string, now = new Date()): Promise<CustomerRow[]> {
  const customers = await db.customer.findMany({
    where: { brandId },
    include: {
      shop: {
        select: {
          trialsAsShop: {
            where: { brandId },
            orderBy: { createdAt: "desc" },
            select: { status: true, receivedAt: true, reorders: { where: { status: "DELIVERED" }, select: { deliveredAt: true, totalMxn: true } } },
          },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });
  return customers.map((c) => {
    const trials = c.shop?.trialsAsShop ?? [];
    const orders = trials.flatMap((t) => t.reorders);
    const lastOrderAt = orders.reduce<Date | null>((m, o) => (o.deliveredAt && (!m || o.deliveredAt > m) ? o.deliveredAt : m), null);
    const trialReceivedAt = trials.reduce<Date | null>((m, t) => (t.receivedAt && (!m || t.receivedAt > m) ? t.receivedAt : m), null);
    return {
      id: c.id,
      name: c.name,
      contactName: c.contactName,
      email: c.email,
      phone: c.phone,
      city: c.city,
      state: c.state,
      source: c.source,
      since: c.createdAt,
      stage: stageOf({ stage: c.stage, lastOrderAt, trialReceivedAt }, now),
      isNew: isNew(c.createdAt, now),
      orders: orders.length,
      spentMxn: round2(orders.reduce((n, o) => n + (o.totalMxn ?? 0), 0)),
      lastOrderAt,
      trialStatus: trials[0]?.status ?? null,
      card: cardLabel(c),
      cardExpired: cardExpired(c.cardExpMonth, c.cardExpYear, now),
    };
  });
}

/** Datos del formulario de cliente, limpios. Devuelve un error si falta el nombre o el correo no sirve. */
export function customerFields(form: FormData): { data?: Record<string, string | null>; error?: string } {
  const t = (k: string, max = 120) => String(form.get(k) ?? "").trim().slice(0, max) || null;
  const name = t("name");
  if (!name) return { error: "Escribe el nombre del negocio o de la persona." };
  const email = t("email")?.toLowerCase() ?? null;
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "El correo no parece válido." };
  return {
    data: {
      name, email,
      contactName: t("contactName"),
      phone: t("phone", 30),
      city: t("city", 80),
      state: t("state", 60),
    },
  };
}
