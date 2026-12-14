import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { Stat } from "@/components/ui";
import { SUBSCRIPTION_MXN, commissionPctFor, isMonthKey, monthKey, monthLabel, monthRange, mxn, statement } from "@/lib/commission";

/** Correos de quienes administran Mu9 (separados por coma), en la variable MU9_ADMIN_EMAILS. */
function isAdmin(email: string) {
  return (process.env.MU9_ADMIN_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean).includes(email.toLowerCase());
}

/** Lo que gana Mu9 en el mes: comisiones de cada marca + suscripciones. Solo para administradores. */
export default async function AdminCommissions({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const user = await requireUser();
  if (!isAdmin(user.email)) notFound();
  const { mes } = await searchParams;
  const month = isMonthKey(mes) ? mes : monthKey(new Date());
  const { start, end } = monthRange(month);
  const brands = await db.organization.findMany({
    where: { kind: "BRAND" },
    include: { trialsAsBrand: { include: { reorders: { where: { status: "DELIVERED", deliveredAt: { gte: start, lt: end } } } } } },
    orderBy: { name: "asc" },
  });
  const rows = brands
    .map((b) => ({ brand: b, ...statement(b.trialsAsBrand.flatMap((t) => t.reorders)) }))
    .sort((a, b) => b.commissionMxn - a.commissionMxn);
  const commission = rows.reduce((n, r) => n + r.commissionMxn, 0);
  const sales = rows.reduce((n, r) => n + r.salesMxn, 0);
  const subs = rows.length * SUBSCRIPTION_MXN;
  const prev = monthKey(new Date(start.getFullYear(), start.getMonth() - 1, 1));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <p className="text-sm font-semibold text-muted">Administración de Mu9</p>
          <h1 className="text-3xl font-extrabold tracking-tight">Lo que gana Mu9 · {monthLabel(month)}</h1>
        </div>
        <Link href={`?mes=${prev}`} className="btn-secondary btn-sm ml-auto">Mes anterior</Link>
        {month !== monthKey(new Date()) && <Link href="?" className="btn-secondary btn-sm">Este mes</Link>}
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Ventas recurrentes" value={mxn(sales)} icon="chart" />
        <Stat label="Comisiones" value={mxn(commission)} icon="coin" />
        <Stat label={`Suscripciones (${rows.length})`} value={mxn(subs)} icon="box" />
        <Stat label="Total" value={mxn(commission + subs)} icon="coin" />
      </div>
      <div className="card overflow-x-auto p-0!">
        <table className="w-full text-left text-sm">
          <thead className="text-muted"><tr><th className="p-3">Marca</th><th>Recompras</th><th>Ventas</th><th>%</th><th className="pr-3">Comisión</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.brand.id} className="border-t border-line">
                <td className="p-3 font-medium">{r.brand.name}</td>
                <td>{r.orders}</td>
                <td>{mxn(r.salesMxn)}</td>
                <td>{commissionPctFor(r.brand)}%</td>
                <td className="pr-3 font-semibold">{mxn(r.commissionMxn)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
