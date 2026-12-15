import Link from "next/link";
import { db } from "@/lib/db";
import { type ContactAdminFilters, PAGE_SIZE, contactAdminWhere, fmtDate, fmtDateTime, pageOf, withParams, requireAdmin } from "@/lib/admin";
import { CONTACT_STATUS } from "@/lib/contacts";
import { CHANNELS, CHANNEL_LABEL } from "@/lib/outreach";
import { splitList } from "@/lib/text";
import { DateRange, Header, Pager, td, th } from "../ui";

/** A qué comercios les escribió cada marca, por dónde y qué contestaron. */
export default async function AdminContacts({ searchParams }: { searchParams: Promise<ContactAdminFilters> }) {
  await requireAdmin();
  const f = await searchParams;
  const page = pageOf(f.page);
  const where = contactAdminWhere(f);
  const [rows, total, brands] = await Promise.all([
    db.contactRequest.findMany({
      where,
      include: { brand: { select: { id: true, name: true } }, place: { select: { name: true, city: true, state: true, phone: true, email: true, claimedBy: { select: { id: true } } } }, _count: { select: { events: true } } },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    db.contactRequest.count({ where }),
    db.organization.findMany({ where: { kind: "BRAND" }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);
  const params = { ...f, page: undefined };

  return (
    <div className="space-y-5">
      <Header title="Contactos a comercios" subtitle="Cada comercio al que una marca le escribió desde Mu9."
        excel={withParams("/admin/exportar", { ...params, que: "contactos" })} />
      <form className="card flex flex-wrap items-center gap-2 p-4!">
        <input name="q" defaultValue={f.q} placeholder="Comercio, ciudad, marca o mensaje…" className="input min-w-64 flex-1 py-2!" />
        <select name="marca" defaultValue={f.marca ?? ""} className="input w-44! py-2!">
          <option value="">Todas las marcas</option>
          {brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
        <select name="estatus" defaultValue={f.estatus ?? ""} className="input w-44! py-2!">
          <option value="">Cualquier estatus</option>
          {Object.entries(CONTACT_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select name="canal" defaultValue={f.canal ?? ""} className="input w-40! py-2!">
          <option value="">Cualquier canal</option>
          {["app", ...CHANNELS].map((c) => <option key={c} value={c}>{CHANNEL_LABEL[c] ?? "Mu9"}</option>)}
        </select>
        <DateRange desde={f.desde} hasta={f.hasta} />
        <button className="btn btn-sm">Buscar</button>
      </form>
      <div className="card overflow-x-auto p-0!">
        <table className="w-full text-left text-sm">
          <thead className="text-muted"><tr><th className={th}>Comercio</th><th className={th}>Marca</th><th className={th}>Canales</th><th className={th}>Estatus</th><th className={th}>Movimientos</th><th className={th}>Último contacto</th><th className={th}>Primer contacto</th></tr></thead>
          <tbody>
            {rows.map((c) => (
              <tr key={c.id} className="border-t border-line hover:bg-canvas">
                <td className={td}>
                  {c.place.claimedBy ? <Link href={`/admin/cuentas/${c.place.claimedBy.id}`} className="font-semibold hover:underline">{c.place.name}</Link> : <span className="font-semibold">{c.place.name}</span>}
                  <div className="text-xs text-muted">{c.place.city}, {c.place.state}{c.place.claimedBy ? " · ya tiene cuenta" : ""}</div>
                </td>
                <td className={td}><Link href={`/admin/cuentas/${c.brand.id}`} className="hover:underline">{c.brand.name}</Link></td>
                <td className={td}>{splitList(c.channels).map((x) => CHANNEL_LABEL[x] ?? "Mu9").join(", ") || "—"}</td>
                <td className={td}>{CONTACT_STATUS[c.status] ?? c.status}</td>
                <td className={td}>{c._count.events}</td>
                <td className={`${td} whitespace-nowrap`}>{fmtDateTime(c.lastContactAt)}</td>
                <td className={`${td} whitespace-nowrap`}>{fmtDate(c.createdAt)}</td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={7} className="p-6 text-center text-muted">No hay contactos con esos filtros.</td></tr>}
          </tbody>
        </table>
      </div>
      <Pager base="/admin/contactos" params={params} page={page} total={total} />
    </div>
  );
}
