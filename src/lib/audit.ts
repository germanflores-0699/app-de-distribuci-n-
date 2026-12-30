import type { PrismaClient } from "@prisma/client";

/**
 * Bitácora de cambios. Cada alta, cambio o baja en las tablas de clientes queda en AuditLog con
 * quién lo hizo, cuándo, qué cambió y desde qué IP. La escribe sola la extensión de `db` (src/lib/db.ts);
 * `logEvent` sirve para lo que no es un cambio: ver datos fiscales, exportar, entrar.
 */

/** Tablas que se auditan. El directorio (Place) se queda fuera: son miles de altas del INEGI. */
export const AUDITED_MODELS = new Set([
  "Organization", "User", "Product", "TrialOffer", "TrialRequest", "Reorder", "ShipmentEvent",
  "ContactRequest", "EmailAccount", "ShareCard", "BusinessFile", "InviteLink", "Customer", "ShippingLabel",
]);

export const WRITE_OPS = new Set(["create", "update", "upsert", "delete", "createMany", "updateMany", "deleteMany"]);

/** Campos que nunca se copian a la bitácora: contraseñas y archivos. */
const HIDDEN = new Set(["passwordHash", "smtpPassword", "data", "image", "cardToken", "totpSecret", "recoveryCodes", "token"]);

type Row = Record<string, unknown>;

export function redact(row: Row | null | undefined): Row | null {
  if (!row) return null;
  const out: Row = {};
  for (const [k, v] of Object.entries(row)) {
    if (HIDDEN.has(k)) out[k] = v == null ? null : "[oculto]";
    else if (v instanceof Uint8Array) out[k] = "[archivo]";
    else if (v instanceof Date) out[k] = v.toISOString();
    else if (v !== null && typeof v === "object") continue; // relaciones incluidas: no son de esta tabla
    else out[k] = v;
  }
  return out;
}

/** Campos que cambiaron entre antes y después: { campo: [antes, después] }. */
export function diff(before: Row | null, after: Row | null): Record<string, [unknown, unknown]> {
  const a = redact(before) ?? {};
  const b = redact(after) ?? {};
  const out: Record<string, [unknown, unknown]> = {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (k === "updatedAt") continue;
    if (JSON.stringify(a[k] ?? null) !== JSON.stringify(b[k] ?? null)) out[k] = [a[k] ?? null, b[k] ?? null];
  }
  return out;
}

/** Id del renglón y las cuentas a las que toca, para ver después el historial de cada cliente. */
export function keysOf(model: string, row: Row | null): { entityId: string | null; orgId: string | null; orgId2: string | null } {
  const r = row ?? {};
  const s = (k: string) => (typeof r[k] === "string" ? (r[k] as string) : null);
  const entityId = s("id") ?? s("organizationId") ?? s("productId");
  if (model === "Organization") return { entityId, orgId: s("id"), orgId2: s("invitedById") };
  return { entityId, orgId: s("organizationId") ?? s("brandId"), orgId2: s("shopId") };
}

const ACTION: Record<string, string> = { create: "CREATE", createMany: "CREATE", update: "UPDATE", updateMany: "UPDATE", upsert: "UPDATE", delete: "DELETE", deleteMany: "DELETE" };
export const actionOf = (op: string) => ACTION[op] ?? op.toUpperCase();

/** Quién está haciendo el cambio, desde la cookie de sesión. Fuera de una petición (semilla) es el sistema. */
export async function currentActor(base: PrismaClient): Promise<{ userId: string | null; email: string | null; ip: string | null }> {
  try {
    const { cookies, headers } = await import("next/headers");
    const [jar, h] = await Promise.all([cookies(), headers()]);
    const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || null;
    const token = jar.get("mm_session")?.value;
    if (!token) return { userId: null, email: null, ip };
    const session = await base.session.findUnique({ where: { token }, select: { user: { select: { id: true, email: true } } } });
    return { userId: session?.user.id ?? null, email: session?.user.email ?? null, ip };
  } catch {
    return { userId: null, email: null, ip: null };
  }
}

export type AuditEntry = {
  action: string;
  entity: string;
  entityId?: string | null;
  orgId?: string | null;
  orgId2?: string | null;
  summary?: string;
  changes?: object | null;
  /** Para cuando la sesión todavía no está en la cookie (al entrar). */
  actorUserId?: string;
  actorEmail?: string;
};

/** Escribe un renglón en la bitácora. Nunca hace fallar la operación que se está registrando. */
export async function writeAudit(base: PrismaClient, entry: AuditEntry) {
  try {
    const actor = await currentActor(base);
    await base.auditLog.create({
      data: {
        action: entry.action,
        entity: entry.entity,
        entityId: entry.entityId ?? null,
        orgId: entry.orgId ?? null,
        orgId2: entry.orgId2 ?? null,
        summary: entry.summary ?? "",
        changes: (entry.changes ?? undefined) as never,
        actorUserId: entry.actorUserId ?? actor.userId,
        actorEmail: entry.actorEmail ?? actor.email,
        ip: actor.ip,
      },
    });
  } catch (e) {
    console.error("No se pudo escribir la bitácora", e);
  }
}
