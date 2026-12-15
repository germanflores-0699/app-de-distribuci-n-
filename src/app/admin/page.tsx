import Link from "next/link";
import { db } from "@/lib/db";
import { Avatar, Stat } from "@/components/ui";
import { AUDIT_ACTIONS, AUDIT_TABLES, fmtDate, fmtDateTime, requireAdmin } from "@/lib/admin";
import { TRIAL_STATUS } from "@/lib/trials";
import { monthKey, monthRange, mxn } from "@/lib/commission";

/** Resumen para el dueño: cuántos clientes hay, qué se está moviendo y lo último que pasó. */
export default async function AdminHome() {
  await requireAdmin();
  const { start, end } = monthRange(monthKey(new Date()));
  const weekAgo = new Date(Date.now() - 7 * 86400_000);
  const [brands, shops, users, newThisWeek, withFiscal, trialsByStatus, contacts, sold, latest, changes] = await Promise.all([
    db.organization.count({ where: { kind: "BRAND" } }),
    db.organization.count({ where: { kind: "SHOP" } }),
    db.user.count(),
    db.organization.count({ where: { createdAt: { gte: weekAgo } } }),
    db.organization.count({ where: { kind: "SHOP", rfc: { not: null } } }),
    db.trialRequest.groupBy({ by: ["status"], _count: true }),
    db.contactRequest.count(),
    db.reorder.aggregate({ where: { status: "DELIVERED", deliveredAt: { gte: start, lt: end } }, _sum: { totalMxn: true, commissionMxn: true }, _count: true }),
    db.organization.findMany({
      orderBy: { createdAt: "desc" },
      take: 8,
      include: { users: { select: { email: true }, take: 1 }, invitedBy: { select: { name: true } } },
    }),
    db.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 8 }),
  ]);
  const [visits] = await db.$queryRaw<{ n: bigint }[]>`SELECT COUNT(DISTINCT "visitorId") AS n FROM "PageView" WHERE "createdAt" >= ${weekAgo}`;
  const trials = Object.fromEntries(trialsByStatus.map((s) => [s.status, s._count]));
  const totalTrials = trialsByStatus.reduce((n, s) => n + s._count, 0);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight">Todo Mu9 en un lugar</h1>
        <p className="mt-1 text-muted">Cada marca, comercio, solicitud, envío y cobro. Solo tú ves esta sección.</p>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Link href="/admin/cuentas?tipo=BRAND"><Stat label="Marcas" value={brands} icon="store" /></Link>
        <Link href="/admin/cuentas?tipo=SHOP"><Stat label="Comercios" value={shops} icon="pin" /></Link>
        <Stat label="Nuevos esta semana" value={newThisWeek} icon="sparkle" />
        <Link href="/admin/visitas?dias=7"><Stat label="Visitantes (7 días)" value={Number(visits?.n ?? 0).toLocaleString("es-MX")} icon="search" /></Link>
        <Link href="/admin/solicitudes"><Stat label="Solicitudes de prueba" value={totalTrials} icon="gift" /></Link>
        <Link href="/admin/solicitudes?estatus=SHIPPED"><Stat label="Envíos en camino" value={trials.SHIPPED ?? 0} icon="truck" /></Link>
        <Link href="/admin/comisiones"><Stat label="Comisión del mes" value={mxn(sold._sum.commissionMxn ?? 0)} icon="coin" /></Link>
        <Link href="/admin/contactos"><Stat label="Contactos a comercios" value={contacts} icon="mail" /></Link>
      </div>

      <div className="flex flex-wrap gap-2 text-sm">
        {Object.entries(TRIAL_STATUS).map(([k, label]) => (
          <Link key={k} href={`/admin/solicitudes?estatus=${k}`} className="chip">{label}: {trials[k] ?? 0}</Link>
        ))}
        <span className="chip">Comercios con datos fiscales: {withFiscal} de {shops}</span>
        <span className="chip">Usuarios: {users}</span>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card space-y-3">
          <div className="flex items-center">
            <h2 className="text-lg font-bold">Últimos registros</h2>
            <Link href="/admin/cuentas" className="ml-auto text-sm font-semibold text-brand-400">Ver todos</Link>
          </div>
          {latest.length === 0 && <p className="text-sm text-muted">Aún no se registra nadie.</p>}
          {latest.map((o) => (
            <Link key={o.id} href={`/admin/cuentas/${o.id}`} className="flex items-center gap-3 rounded-2xl p-2 hover:bg-canvas">
              <Avatar name={o.name} className="h-10 w-10 text-sm" />
              <div className="min-w-0 flex-1">
                <div className="truncate font-semibold">{o.name} <span className="text-xs font-normal text-muted">{o.kind === "BRAND" ? "Marca" : "Comercio"}</span></div>
                <div className="truncate text-sm text-muted">
                  {[o.city, o.state].filter(Boolean).join(", ")} · {o.users[0]?.email}
                  {o.invitedBy && ` · por link de ${o.invitedBy.name}`}
                </div>
              </div>
              <span className="text-xs text-muted">{fmtDate(o.createdAt)}</span>
            </Link>
          ))}
        </section>

        <section className="card space-y-3">
          <div className="flex items-center">
            <h2 className="text-lg font-bold">Últimos cambios</h2>
            <Link href="/admin/bitacora" className="ml-auto text-sm font-semibold text-brand-400">Bitácora completa</Link>
          </div>
          {changes.length === 0 && <p className="text-sm text-muted">Sin movimientos todavía.</p>}
          {changes.map((c) => (
            <div key={c.id} className="flex gap-3 text-sm">
              <span className="w-40 shrink-0 whitespace-nowrap text-muted">{fmtDateTime(c.createdAt)}</span>
              <span>
                <strong>{AUDIT_ACTIONS[c.action] ?? c.action}</strong> · {AUDIT_TABLES[c.entity] ?? c.entity}
                {c.summary && ` · ${c.summary}`}
                <span className="text-muted"> · {c.actorEmail ?? "sistema"}</span>
              </span>
            </div>
          ))}
        </section>
      </div>

      <section className="card space-y-3">
        <h2 className="text-lg font-bold">Respaldo y Excel</h2>
        <p className="text-sm text-muted">
          Descarga toda la base en un Excel: una hoja por tabla (cuentas, usuarios, productos, solicitudes, envíos, recompras,
          contactos y bitácora). Las contraseñas y los archivos no van en el Excel.
        </p>
        <div className="flex flex-wrap gap-2">
          <a href="/admin/exportar?que=todo" className="btn-brand">Descargar todo en Excel</a>
          <a href="/admin/exportar?que=cuentas&tipo=SHOP" className="btn-secondary">Solo comercios</a>
          <a href="/admin/exportar?que=cuentas&tipo=BRAND" className="btn-secondary">Solo marcas</a>
        </div>
      </section>
    </div>
  );
}
