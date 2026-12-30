import { notFound, redirect } from "next/navigation";
import type { Prisma } from "@prisma/client";
import { currentSession } from "./session";
import { TRIAL_STATUS } from "./trials";
import { CONTACT_STATUS } from "./contacts";

/**
 * Panel del dueño de Mu9. Solo entran los correos de MU9_ADMIN_EMAILS (separados por coma).
 * A cualquier otra persona la página le responde "no existe", para no anunciar que hay un panel.
 */
export function isAdmin(email: string | null | undefined): boolean {
  if (!email) return false;
  return (process.env.MU9_ADMIN_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean).includes(email.toLowerCase());
}

/** Cuánto vale el código de dos pasos en una sesión antes de pedirlo otra vez. */
export const ADMIN_2FA_HOURS = 12;

/** ¿Esta sesión ya puso su código de dos pasos hace menos de 12 horas? */
export function adminVerified(session: { adminVerifiedAt: Date | null }): boolean {
  return Boolean(session.adminVerifiedAt && Date.now() - session.adminVerifiedAt.getTime() < ADMIN_2FA_HOURS * 3600_000);
}

/**
 * Para entrar al panel del dueño hacen falta tres cosas: sesión iniciada, que el correo esté en
 * MU9_ADMIN_EMAILS y el código de dos pasos de su celular (cada 12 horas).
 */
export async function requireAdmin(next = "/admin") {
  const session = await currentSession();
  if (!session) redirect(`/entrar?next=${encodeURIComponent(next)}`);
  const user = session.user;
  if (!isAdmin(user.email)) notFound();
  if (!user.totpEnabledAt) redirect("/acceso-dueno/configurar");
  if (!adminVerified(session)) redirect(`/acceso-dueno/verificar?next=${encodeURIComponent(next)}`);
  return user;
}

/** Igual que requireAdmin, para descargas y archivos: sin redirigir, solo dice si puede. */
export async function adminForRoute() {
  const session = await currentSession();
  if (!session || !isAdmin(session.user.email) || !session.user.totpEnabledAt || !adminVerified(session)) return null;
  return session.user;
}

/** RFC a medias para las listas (GOMA•••••12A). Completo solo en la ficha, y queda en la bitácora. */
export function maskRfc(rfc: string | null | undefined): string {
  if (!rfc) return "";
  return rfc.length <= 6 ? "•".repeat(rfc.length) : `${rfc.slice(0, 4)}${"•".repeat(rfc.length - 7)}${rfc.slice(-3)}`;
}

const TZ = "America/Mexico_City";
export const fmtDate = (d: Date | null | undefined) => (d ? d.toLocaleDateString("es-MX", { timeZone: TZ, day: "2-digit", month: "short", year: "numeric" }) : "");
export const fmtDateTime = (d: Date | null | undefined) =>
  d ? d.toLocaleString("es-MX", { timeZone: TZ, day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "";

export const PAGE_SIZE = 50;
export function pageOf(p: string | undefined) {
  const n = Number(p);
  return Number.isInteger(n) && n > 1 ? n : 1;
}

/** Fecha "2026-12-10" a Date (inicio del día en CDMX). */
function day(s: string | undefined, endOfDay = false): Date | undefined {
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return undefined;
  const d = new Date(`${s}T00:00:00-06:00`);
  return endOfDay ? new Date(d.getTime() + 86400_000) : d;
}
function range(desde?: string, hasta?: string) {
  const gte = day(desde);
  const lt = day(hasta, true);
  return gte || lt ? { ...(gte && { gte }), ...(lt && { lt }) } : undefined;
}
const has = (q?: string) => (q ?? "").trim();
const ci = (q: string) => ({ contains: q, mode: "insensitive" as const });

// ── Cuentas (marcas y comercios) ─────────────────────────────────────────────
export type AccountFilters = { tipo?: string; q?: string; estado?: string; desde?: string; hasta?: string; fiscal?: string; marca?: string; page?: string };

export function accountWhere(f: AccountFilters): Prisma.OrganizationWhereInput {
  const q = has(f.q);
  return {
    ...(f.tipo === "BRAND" || f.tipo === "SHOP" ? { kind: f.tipo } : {}),
    ...(f.estado ? { state: f.estado } : {}),
    ...(range(f.desde, f.hasta) ? { createdAt: range(f.desde, f.hasta) } : {}),
    ...(f.fiscal === "si" ? { rfc: { not: null } } : f.fiscal === "no" ? { rfc: null } : {}),
    ...(f.marca ? { invitedById: f.marca } : {}),
    ...(q
      ? {
          OR: [
            { name: ci(q) }, { city: ci(q) }, { rfc: ci(q) }, { legalName: ci(q) }, { phone: ci(q) },
            { instagram: ci(q) }, { postalCode: ci(q) }, { users: { some: { OR: [{ email: ci(q) }, { name: ci(q) }] } } },
          ],
        }
      : {}),
  };
}

// ── Solicitudes de prueba y envíos ───────────────────────────────────────────
export type TrialAdminFilters = { q?: string; estatus?: string; estado?: string; marca?: string; desde?: string; hasta?: string; envio?: string; page?: string };

export function trialAdminWhere(f: TrialAdminFilters): Prisma.TrialRequestWhereInput {
  const q = has(f.q);
  return {
    ...(f.estatus && TRIAL_STATUS[f.estatus] ? { status: f.estatus } : {}),
    ...(f.estado ? { state: f.estado } : {}),
    ...(f.marca ? { brandId: f.marca } : {}),
    ...(range(f.desde, f.hasta) ? { createdAt: range(f.desde, f.hasta) } : {}),
    ...(f.envio === "sin-guia" ? { status: "SHIPPED", trackingNumber: null } : {}),
    ...(q
      ? {
          OR: [
            { contactName: ci(q) }, { email: ci(q) }, { phone: ci(q) }, { city: ci(q) }, { postalCode: ci(q) },
            { trackingNumber: ci(q) }, { trackingCode: ci(q) }, { shop: { name: ci(q) } }, { brand: { name: ci(q) } },
          ],
        }
      : {}),
  };
}

// ── Contactos de marcas a comercios ──────────────────────────────────────────
export type ContactAdminFilters = { q?: string; estatus?: string; marca?: string; canal?: string; desde?: string; hasta?: string; page?: string };

export function contactAdminWhere(f: ContactAdminFilters): Prisma.ContactRequestWhereInput {
  const q = has(f.q);
  return {
    ...(f.estatus && CONTACT_STATUS[f.estatus] ? { status: f.estatus } : {}),
    ...(f.marca ? { brandId: f.marca } : {}),
    ...(f.canal ? { channels: { contains: f.canal } } : {}),
    ...(range(f.desde, f.hasta) ? { createdAt: range(f.desde, f.hasta) } : {}),
    ...(q ? { OR: [{ place: { name: ci(q) } }, { place: { city: ci(q) } }, { brand: { name: ci(q) } }, { message: ci(q) }] } : {}),
  };
}

// ── Bitácora ─────────────────────────────────────────────────────────────────
export type AuditFilters = { q?: string; accion?: string; tabla?: string; cuenta?: string; desde?: string; hasta?: string; page?: string };

export const AUDIT_ACTIONS: Record<string, string> = {
  CREATE: "Alta", UPDATE: "Cambio", DELETE: "Baja", VIEW: "Consulta", EXPORT: "Exportación", LOGIN: "Entrada", LOGIN_FAILED: "Entrada fallida",
  "2FA_OK": "Código de dos pasos correcto", "2FA_FAILED": "Código de dos pasos incorrecto", "2FA_ENABLED": "Activó dos pasos",
  RESET_REQUESTED: "Pidió recuperar contraseña", RESET_LINK: "Enlace de contraseña nueva creado", PASSWORD_RESET: "Puso contraseña nueva",
};
export const AUDIT_TABLES: Record<string, string> = {
  Organization: "Cuenta", User: "Usuario", Product: "Producto", TrialOffer: "Oferta de prueba", TrialRequest: "Solicitud de prueba",
  Reorder: "Recompra", ShipmentEvent: "Envío", ShippingLabel: "Guía de paquetería", ContactRequest: "Contacto", EmailAccount: "Correo de la marca",
  ShareCard: "Link de la marca", BusinessFile: "Archivo del comercio", InviteLink: "Link de registro", Export: "Exportación", Session: "Sesión",
};

export function auditWhere(f: AuditFilters): Prisma.AuditLogWhereInput {
  const q = has(f.q);
  return {
    ...(f.accion && AUDIT_ACTIONS[f.accion] ? { action: f.accion } : {}),
    ...(f.tabla ? { entity: f.tabla } : {}),
    ...(f.cuenta ? { OR: [{ orgId: f.cuenta }, { orgId2: f.cuenta }] } : {}),
    ...(range(f.desde, f.hasta) ? { createdAt: range(f.desde, f.hasta) } : {}),
    ...(q ? { AND: [{ OR: [{ actorEmail: ci(q) }, { entityId: q }, { summary: ci(q) }, { ip: q }] }] } : {}),
  };
}

/** Arma la URL con los filtros actuales más los cambios. */
export function withParams(base: string, current: Record<string, string | undefined>, extra: Record<string, string | undefined> = {}) {
  const p = new URLSearchParams(Object.entries({ ...current, ...extra }).filter(([, v]) => v) as [string, string][]);
  return p.toString() ? `${base}?${p}` : base;
}

/** Nombre en español de los campos que más cambian, para leer la bitácora. */
export const FIELD_LABELS: Record<string, string> = {
  name: "nombre", phone: "teléfono", email: "correo", address: "dirección", neighborhood: "colonia", postalCode: "CP", city: "ciudad", state: "estado",
  interior: "interior", instagram: "redes", website: "sitio web", rfc: "RFC", legalName: "razón social", personType: "tipo de persona",
  taxRegime: "régimen fiscal", cfdiUse: "uso de CFDI", taxPostalCode: "CP fiscal", status: "estatus", carrier: "paquetería",
  trackingNumber: "guía", shippedAt: "enviada", receivedAt: "recibida", soldUnits: "vendidas", sentUnits: "piezas", brandNote: "nota",
  subscriptionStatus: "suscripción", commissionPct: "comisión %", passwordHash: "contraseña", smtpPassword: "contraseña del correo",
  units: "piezas", deliveredAt: "entregada", totalMxn: "venta", commissionMxn: "comisión", priceMxn: "precio", published: "publicado",
  description: "descripción", channels: "canales", lastContactAt: "último contacto", data: "archivo",
};
export const fieldLabel = (k: string) => FIELD_LABELS[k] ?? k;
