import Link from "next/link";
import { db } from "@/lib/db";
import { type AccountFilters, PAGE_SIZE, accountWhere, fmtDate, maskRfc, pageOf, withParams, requireAdmin } from "@/lib/admin";
import { STATE_NAMES } from "@/lib/geo";
import { DateRange, Header, Pager, td, th } from "../ui";

const SUBSCRIPTION: Record<string, string> = { TRIAL: "Prueba", ACTIVE: "Activa", PAST_DUE: "Pago pendiente", CANCELED: "Cancelada" };

/** Todas las marcas o todos los comercios registrados, con búsqueda y filtros. */
export default async function Accounts({ searchParams }: { searchParams: Promise<AccountFilters> }) {
  await requireAdmin();
  const f = await searchParams;
  const page = pageOf(f.page);
  const where = accountWhere(f);
  const shops = f.tipo === "SHOP";
  const brandsOnly = f.tipo === "BRAND";
  const [rows, total, brands] = await Promise.all([
    db.organization.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: {
        users: { select: { email: true, name: true }, orderBy: { createdAt: "asc" }, take: 1 },
        invitedBy: { select: { id: true, name: true } },
        files: { select: { kind: true } },
        _count: { select: { trialsAsBrand: true, trialsAsShop: true, products: true, invited: true, contactsSent: true } },
      },
    }),
    db.organization.count({ where }),
    shops ? db.organization.findMany({ where: { kind: "BRAND" }, select: { id: true, name: true }, orderBy: { name: "asc" } }) : [],
  ]);
  const params = { ...f, page: undefined };
  const title = shops ? "Comercios" : brandsOnly ? "Marcas" : "Todas las cuentas";

  return (
    <div className="space-y-5">
      <Header title={title} subtitle={shops ? "Negocios que se registraron, con sus datos de envío y fiscales." : brandsOnly ? "Marcas que venden en Mu9." : undefined}
        excel={withParams("/admin/exportar", { ...params, que: "cuentas" })} />

      <form className="card flex flex-wrap items-center gap-2 p-4!">
        {f.tipo && <input type="hidden" name="tipo" value={f.tipo} />}
        <input name="q" defaultValue={f.q} placeholder="Nombre, correo, RFC, teléfono, ciudad, CP…" className="input min-w-64 flex-1 py-2!" />
        <select name="estado" defaultValue={f.estado ?? ""} className="input w-48! py-2!">
          <option value="">Todos los estados</option>
          {STATE_NAMES.map((s) => <option key={s}>{s}</option>)}
        </select>
        {shops && (
          <>
            <select name="marca" defaultValue={f.marca ?? ""} className="input w-48! py-2!">
              <option value="">Llegó por cualquier marca</option>
              {brands.map((b) => <option key={b.id} value={b.id}>Link de {b.name}</option>)}
            </select>
            <select name="fiscal" defaultValue={f.fiscal ?? ""} className="input w-44! py-2!">
              <option value="">Con o sin RFC</option>
              <option value="si">Con datos fiscales</option>
              <option value="no">Sin datos fiscales</option>
            </select>
          </>
        )}
        <DateRange desde={f.desde} hasta={f.hasta} />
        <button className="btn btn-sm">Buscar</button>
        {Object.entries(params).some(([k, v]) => v && k !== "tipo") && <Link href={withParams("/admin/cuentas", { tipo: f.tipo })} className="text-sm text-muted underline">Limpiar</Link>}
      </form>

      <div className="card overflow-x-auto p-0!">
        <table className="w-full text-left text-sm">
          <thead className="text-muted">
            <tr>
              <th className={th}>Nombre</th>
              {!f.tipo && <th className={th}>Tipo</th>}
              <th className={th}>Ubicación</th>
              <th className={th}>Contacto</th>
              {!brandsOnly && <th className={th}>RFC</th>}
              {!brandsOnly && <th className={th}>Llegó por</th>}
              <th className={th}>{brandsOnly ? "Productos · Comercios · Pruebas" : "Pruebas"}</th>
              <th className={th}>Registro</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((o) => (
              <tr key={o.id} className="border-t border-line hover:bg-canvas">
                <td className={td}>
                  <Link href={`/admin/cuentas/${o.id}`} className="font-semibold hover:underline">{o.name}</Link>
                  {o.kind === "BRAND" && <div className="text-xs text-muted">Suscripción: {SUBSCRIPTION[o.subscriptionStatus] ?? o.subscriptionStatus}</div>}
                </td>
                {!f.tipo && <td className={td}>{o.kind === "BRAND" ? "Marca" : "Comercio"}</td>}
                <td className={td}>{[o.city, o.state].filter(Boolean).join(", ")}{o.postalCode && <div className="text-xs text-muted">CP {o.postalCode}</div>}</td>
                <td className={td}>
                  <div>{o.users[0]?.name}</div>
                  <div className="text-xs text-muted">{o.users[0]?.email}{o.phone && ` · ${o.phone}`}</div>
                </td>
                {!brandsOnly && (
                  <td className={`${td} font-mono text-xs`}>
                    {maskRfc(o.rfc) || <span className="font-sans text-muted">—</span>}
                    {o.files.length > 0 && <div className="font-sans text-muted">{o.files.length} archivo{o.files.length > 1 && "s"}</div>}
                  </td>
                )}
                {!brandsOnly && <td className={td}>{o.invitedBy ? <Link href={`/admin/cuentas/${o.invitedBy.id}`} className="hover:underline">{o.invitedBy.name}</Link> : <span className="text-muted">Directo</span>}</td>}
                <td className={td}>{o.kind === "BRAND" ? `${o._count.products} · ${o._count.invited} · ${o._count.trialsAsBrand}` : o._count.trialsAsShop}</td>
                <td className={`${td} whitespace-nowrap`}>{fmtDate(o.createdAt)}</td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr><td colSpan={8} className="p-6 text-center text-muted">No hay cuentas con esos filtros.</td></tr>
            )}
          </tbody>
        </table>
      </div>
      <Pager base="/admin/cuentas" params={params} page={page} total={total} />
    </div>
  );
}
