import Link from "next/link";
import { db } from "@/lib/db";
import { AUDIT_ACTIONS, AUDIT_TABLES, type AuditFilters, fieldLabel, PAGE_SIZE, auditWhere, fmtDateTime, pageOf, withParams, requireAdmin } from "@/lib/admin";
import { DateRange, Header, Pager, td, th } from "../ui";

function Changes({ value }: { value: unknown }) {
  if (!value || typeof value !== "object") return null;
  const entries = Object.entries(value as Record<string, unknown>);
  return (
    <details>
      <summary className="cursor-pointer text-xs text-muted">{entries.length} campo{entries.length === 1 ? "" : "s"}</summary>
      <div className="mt-1 space-y-0.5 font-mono text-xs">
        {entries.map(([k, v]) => (
          <div key={k} className="break-all">
            <span className="text-muted">{fieldLabel(k)}:</span>{" "}
            {Array.isArray(v) && v.length === 2 ? <>{JSON.stringify(v[0])} → <strong>{JSON.stringify(v[1])}</strong></> : JSON.stringify(v)}
          </div>
        ))}
      </div>
    </details>
  );
}

/** Quién hizo qué y cuándo. Los renglones no se pueden editar ni borrar (lo impide la base). */
export default async function AuditPage({ searchParams }: { searchParams: Promise<AuditFilters> }) {
  await requireAdmin();
  const f = await searchParams;
  const page = pageOf(f.page);
  const where = auditWhere(f);
  const [rows, total, account] = await Promise.all([
    db.auditLog.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE }),
    db.auditLog.count({ where }),
    f.cuenta ? db.organization.findUnique({ where: { id: f.cuenta }, select: { id: true, name: true } }) : null,
  ]);
  const params = { ...f, page: undefined };

  return (
    <div className="space-y-5">
      <Header title="Bitácora" subtitle="Cada alta, cambio y baja de datos, cada vez que alguien entra y cada vez que se ven datos fiscales o se exporta. No se puede borrar."
        excel={withParams("/admin/exportar", { ...params, que: "bitacora" })} />
      {account && <p className="text-sm">Solo la cuenta <Link href={`/admin/cuentas/${account.id}`} className="font-semibold underline">{account.name}</Link> · <Link href={withParams("/admin/bitacora", params, { cuenta: undefined })} className="text-muted underline">ver todas</Link></p>}
      <form className="card flex flex-wrap items-center gap-2 p-4!">
        {f.cuenta && <input type="hidden" name="cuenta" value={f.cuenta} />}
        <input name="q" defaultValue={f.q} placeholder="Correo de quien lo hizo, id, IP…" className="input min-w-64 flex-1 py-2!" />
        <select name="accion" defaultValue={f.accion ?? ""} className="input w-40! py-2!">
          <option value="">Cualquier acción</option>
          {Object.entries(AUDIT_ACTIONS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select name="tabla" defaultValue={f.tabla ?? ""} className="input w-48! py-2!">
          <option value="">Cualquier dato</option>
          {Object.entries(AUDIT_TABLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <DateRange desde={f.desde} hasta={f.hasta} />
        <button className="btn btn-sm">Buscar</button>
      </form>
      <div className="card overflow-x-auto p-0!">
        <table className="w-full text-left text-sm">
          <thead className="text-muted"><tr><th className={th}>Cuándo</th><th className={th}>Quién</th><th className={th}>Acción</th><th className={th}>Dato</th><th className={th}>Cuenta</th><th className={th}>Detalle</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-t border-line">
                <td className={`${td} whitespace-nowrap`}>{fmtDateTime(r.createdAt)}</td>
                <td className={td}>{r.actorEmail ?? <span className="text-muted">Sistema / sin sesión</span>}{r.ip && <div className="text-xs text-muted">{r.ip}</div>}</td>
                <td className={td}>{AUDIT_ACTIONS[r.action] ?? r.action}</td>
                <td className={td}>{AUDIT_TABLES[r.entity] ?? r.entity}<div className="font-mono text-xs text-muted">{r.entityId}</div></td>
                <td className={td}>{r.orgId && <Link href={`/admin/cuentas/${r.orgId}`} className="text-xs underline">ver cuenta</Link>}</td>
                <td className={td}>{r.summary}<Changes value={r.changes} /></td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={6} className="p-6 text-center text-muted">Sin movimientos con esos filtros.</td></tr>}
          </tbody>
        </table>
      </div>
      <Pager base="/admin/bitacora" params={params} page={page} total={total} />
    </div>
  );
}
