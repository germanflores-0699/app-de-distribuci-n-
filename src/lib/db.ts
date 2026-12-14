import { PrismaClient } from "@prisma/client";
import { AUDITED_MODELS, WRITE_OPS, actionOf, diff, keysOf, redact, writeAudit } from "./audit";

type Row = Record<string, unknown>;
/** Llave primaria de un renglón recién creado (casi todas son `id`; ShareCard y ProductImage usan la de su dueño). */
function idWhere(row: Row | null) {
  for (const k of ["id", "organizationId", "productId"]) if (row && typeof row[k] === "string") return { [k]: row[k] };
  return null;
}

type Delegate = { findUnique: (a: unknown) => Promise<Row | null> };

/**
 * Cliente de la base con bitácora: cada escritura en una tabla de clientes deja un renglón en
 * AuditLog con el antes y el después. El resto del código usa `db` igual que siempre.
 */
function createClient() {
  const base = new PrismaClient();
  const delegate = (model: string) => (base as unknown as Record<string, Delegate>)[model.charAt(0).toLowerCase() + model.slice(1)];

  const client = base.$extends({
    name: "bitacora",
    query: {
      $allModels: {
        async $allOperations({ model, operation, args, query }) {
          if (!AUDITED_MODELS.has(model) || !WRITE_OPS.has(operation)) return query(args);
          const a = args as { where?: unknown; data?: unknown };

          // Escrituras masivas: se registra qué se pidió y cuántos renglones tocó.
          if (operation.endsWith("Many")) {
            const result = (await query(args)) as { count?: number };
            await writeAudit(base, {
              action: actionOf(operation),
              entity: model,
              summary: `${result?.count ?? 0} renglones`,
              changes: { where: a.where ?? null, data: Array.isArray(a.data) ? `${a.data.length} renglones` : redact(a.data as Row) },
            });
            return result;
          }

          const before = operation === "create" ? null : await delegate(model).findUnique({ where: a.where }).catch(() => null);
          const result = (await query(args)) as Row;
          const where = operation === "create" ? idWhere(result) : a.where;
          const after: Row | null = operation === "delete" ? null : ((where ? await delegate(model).findUnique({ where }).catch(() => null) : null) ?? result);
          const action = operation === "upsert" && !before ? "CREATE" : actionOf(operation);
          const changes = diff(before, after);
          if (action === "UPDATE" && Object.keys(changes).length === 0) return result;
          await writeAudit(base, { action, entity: model, ...keysOf(model, after ?? before), changes });
          return result;
        },
      },
    },
  });
  return Object.assign(client, { $base: base });
}

const globalForPrisma = globalThis as unknown as { prisma?: ReturnType<typeof createClient> };

export const db = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;

/** Para eventos que no son cambios (ver datos fiscales, exportar, entrar). */
export function logEvent(entry: Parameters<typeof writeAudit>[1]) {
  return writeAudit(db.$base, entry);
}
