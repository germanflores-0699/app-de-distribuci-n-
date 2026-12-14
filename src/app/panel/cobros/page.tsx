import Link from "next/link";
import { db } from "@/lib/db";
import { requireBrand } from "@/lib/auth";
import { Stat } from "@/components/ui";
import { perPieceCommission, commissionPctFor, isMonthKey, monthKey, monthLabel, monthRange, mxn, statement } from "@/lib/commission";

/** La cuenta de la marca con Mu9: recompras entregadas del mes, comisión y suscripción. */
export default async function BillingPage({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const user = await requireBrand();
  const { mes } = await searchParams;
  const month = isMonthKey(mes) ? mes : monthKey(new Date());
  const { start, end } = monthRange(month);
  const sales = await db.reorder.findMany({
    where: { status: "DELIVERED", deliveredAt: { gte: start, lt: end }, trial: { brandId: user.organizationId } },
    include: { trial: { include: { shop: true } } },
    orderBy: { deliveredAt: "desc" },
  });
  const st = statement(sales);
  const prev = monthKey(new Date(start.getFullYear(), start.getMonth() - 1, 1));
  const next = monthKey(end);
  const isCurrent = month === monthKey(new Date());

  return (
    <div className="space-y-6">
      <div>
        <Link href="/panel" className="text-sm text-muted hover:text-ink">← Tu panel</Link>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight">Ventas y comisión</h1>
        <p className="text-muted">
          Cada vez que un negocio vuelve a pedir y se lo entregas, Mu9 se queda con el {commissionPctFor(user.organization)}% de cada pieza (ej. de una pieza de $40, {mxn(perPieceCommission(40, commissionPctFor(user.organization)))}).
          La prueba gratis no paga comisión.
        </p>
      </div>

      <div className="flex items-center gap-2">
        <Link href={`?mes=${prev}`} className="btn-secondary btn-sm">←</Link>
        <span className="min-w-40 text-center font-bold">{monthLabel(month)}</span>
        {!isCurrent && <Link href={`?mes=${next}`} className="btn-secondary btn-sm">→</Link>}
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Vendiste en recompras" value={mxn(st.salesMxn)} icon="chart" />
        <Stat label={`Comisión Mu9`} value={mxn(st.commissionMxn)} icon="coin" />
        <Stat label="Suscripción mensual" value={mxn(st.subscriptionMxn)} icon="box" />
        <Stat label={isCurrent ? "Tu cuenta va en" : "Total del mes"} value={mxn(st.totalMxn)} icon="coin" />
      </div>

      <p className="rounded-2xl bg-amber-400/10 p-3 text-sm text-amber-200 ring-1 ring-amber-400/20">
        Por ahora es solo la cuenta: todavía no se cobra nada. Cuando conectemos el pago, se cargará solo a tu tarjeta cada mes.
      </p>

      <section className="space-y-2">
        <h2 className="text-xl font-extrabold tracking-tight">Recompras entregadas</h2>
        {sales.length === 0 ? (
          <p className="card text-muted">
            No hubo recompras entregadas este mes. Se registran en <Link href="/panel/desempeno" className="underline">Desempeño</Link>.
          </p>
        ) : (
          <div className="card overflow-x-auto p-0!">
            <table className="w-full text-left text-sm">
              <thead className="text-muted">
                <tr><th className="p-3">Negocio</th><th>Fecha</th><th>Piezas</th><th>Precio</th><th>Venta</th><th>Comisión por pieza</th><th className="pr-3">Comisión</th></tr>
              </thead>
              <tbody>
                {sales.map((s) => (
                  <tr key={s.id} className="border-t border-line">
                    <td className="p-3 font-medium">{s.trial.shop.name}<div className="text-xs text-muted">{s.trial.city}</div></td>
                    <td>{s.deliveredAt?.toLocaleDateString("es-MX", { day: "numeric", month: "short" })}</td>
                    <td>{s.units}</td>
                    <td>{s.unitPriceMxn != null ? mxn(s.unitPriceMxn) : "—"}</td>
                    <td>{s.totalMxn != null ? mxn(s.totalMxn) : "Sin precio"}</td>
                    <td>{s.unitPriceMxn != null && s.commissionPct != null ? `${mxn(perPieceCommission(s.unitPriceMxn, s.commissionPct))} × ${s.units}` : "—"}</td>
                    <td className="pr-3">{s.commissionMxn != null ? `${mxn(s.commissionMxn)} (${s.commissionPct}%)` : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
