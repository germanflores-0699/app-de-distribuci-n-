import Link from "next/link";
import { db } from "@/lib/db";
import { PAGE_SIZE, type TrialAdminFilters, fmtDate, pageOf, trialAdminWhere, withParams, requireAdmin } from "@/lib/admin";
import { TRIAL_STATUS } from "@/lib/trials";
import { CARRIERS } from "@/lib/tracking";
import { STATE_NAMES } from "@/lib/geo";
import { mxn } from "@/lib/commission";
import { DateRange, Header, Pager, td, th } from "../ui";

/** Todas las solicitudes de prueba de todas las marcas, con su envío y sus recompras. */
export default async function AdminTrials({ searchParams }: { searchParams: Promise<TrialAdminFilters> }) {
  await requireAdmin();
  const f = await searchParams;
  const page = pageOf(f.page);
  const where = trialAdminWhere(f);
  const [rows, total, brands, byStatus] = await Promise.all([
    db.trialRequest.findMany({
      where,
      include: { brand: { select: { id: true, name: true } }, shop: { select: { id: true, name: true } }, reorders: { select: { status: true, units: true, totalMxn: true } } },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    db.trialRequest.count({ where }),
    db.organization.findMany({ where: { kind: "BRAND" }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    db.trialRequest.groupBy({ by: ["status"], where: { ...where, status: undefined }, _count: true }),
  ]);
  const counts = Object.fromEntries(byStatus.map((s) => [s.status, s._count]));
  const params = { ...f, page: undefined };

  return (
    <div className="space-y-5">
      <Header title="Solicitudes y envíos" subtitle="Cada prueba que un comercio le pidió a una marca: a dónde va, por qué paquetería y si ya hubo recompra."
        excel={withParams("/admin/exportar", { ...params, que: "solicitudes" })} />

      <div className="flex flex-wrap gap-2">
        <Link href={withParams("/admin/solicitudes", params, { estatus: undefined })} className={`chip ${!f.estatus ? "chip-active" : ""}`}>Todas</Link>
        {Object.entries(TRIAL_STATUS).map(([k, label]) => (
          <Link key={k} href={withParams("/admin/solicitudes", params, { estatus: k })} className={`chip ${f.estatus === k ? "chip-active" : ""}`}>{label} ({counts[k] ?? 0})</Link>
        ))}
      </div>

      <form className="card flex flex-wrap items-center gap-2 p-4!">
        {f.estatus && <input type="hidden" name="estatus" value={f.estatus} />}
        <input name="q" defaultValue={f.q} placeholder="Comercio, marca, contacto, correo, teléfono, guía…" className="input min-w-64 flex-1 py-2!" />
        <select name="marca" defaultValue={f.marca ?? ""} className="input w-44! py-2!">
          <option value="">Todas las marcas</option>
          {brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
        <select name="estado" defaultValue={f.estado ?? ""} className="input w-44! py-2!">
          <option value="">Todos los estados</option>
          {STATE_NAMES.map((s) => <option key={s}>{s}</option>)}
        </select>
        <DateRange desde={f.desde} hasta={f.hasta} />
        <button className="btn btn-sm">Buscar</button>
      </form>

      <div className="card overflow-x-auto p-0!">
        <table className="w-full text-left text-sm">
          <thead className="text-muted">
            <tr><th className={th}>Comercio</th><th className={th}>Marca</th><th className={th}>Enviar a</th><th className={th}>Estatus</th><th className={th}>Piezas</th><th className={th}>Paquetería y guía</th><th className={th}>Recompras</th><th className={th}>Pedida</th></tr>
          </thead>
          <tbody>
            {rows.map((t) => {
              const delivered = t.reorders.filter((r) => r.status === "DELIVERED");
              return (
                <tr key={t.id} className="border-t border-line hover:bg-canvas">
                  <td className={td}><Link href={`/admin/cuentas/${t.shop.id}`} className="font-semibold hover:underline">{t.shop.name}</Link><div className="text-xs text-muted">{t.contactName} · {t.phone}</div><div className="text-xs text-muted">{t.email}</div></td>
                  <td className={td}><Link href={`/admin/cuentas/${t.brand.id}`} className="hover:underline">{t.brand.name}</Link></td>
                  <td className={td}>{t.address}, col. {t.neighborhood}<div className="text-xs text-muted">CP {t.postalCode}, {t.city}, {t.state}</div></td>
                  <td className={td}>{TRIAL_STATUS[t.status] ?? t.status}{t.shippedAt && <div className="text-xs text-muted">enviada {fmtDate(t.shippedAt)}</div>}{t.receivedAt && <div className="text-xs text-muted">recibida {fmtDate(t.receivedAt)}</div>}</td>
                  <td className={td}>{t.sentUnits}{t.soldUnits != null && <div className="text-xs text-muted">vendió {t.soldUnits}</div>}</td>
                  <td className={td}>{t.carrier ? CARRIERS[t.carrier]?.name ?? t.carrier : "—"} {t.trackingNumber}<div><Link href={`/rastreo/${t.trackingCode}`} className="text-xs underline">Rastreo</Link></div></td>
                  <td className={td}>{t.reorders.length ? `${t.reorders.length} (${delivered.length} entregadas)` : "—"}{delivered.length > 0 && <div className="text-xs text-muted">{mxn(delivered.reduce((n, r) => n + (r.totalMxn ?? 0), 0))}</div>}</td>
                  <td className={`${td} whitespace-nowrap`}>{fmtDate(t.createdAt)}</td>
                </tr>
              );
            })}
            {rows.length === 0 && <tr><td colSpan={8} className="p-6 text-center text-muted">No hay solicitudes con esos filtros.</td></tr>}
          </tbody>
        </table>
      </div>
      <Pager base="/admin/solicitudes" params={params} page={page} total={total} />
    </div>
  );
}
