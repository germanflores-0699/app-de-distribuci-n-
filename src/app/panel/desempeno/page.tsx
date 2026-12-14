import Link from "next/link";
import { db } from "@/lib/db";
import { requireBrand } from "@/lib/auth";
import { SHOP_TYPES } from "@/lib/shop-types";
import { splitList } from "@/lib/text";
import { RESULT, classify, daysSince, sellThrough, summarize, summarizeBy } from "@/lib/performance";
import { addReorder, deliverReorder, reportSales } from "./actions";
import { commissionPctFor } from "@/lib/commission";

const pct = (n: number | null) => (n == null ? "—" : `${n}%`);

export default async function PerformancePage() {
  const user = await requireBrand();
  const now = new Date();
  const [received, inTransit, priced] = await Promise.all([
    db.trialRequest.findMany({
      where: { brandId: user.organizationId, status: "RECEIVED" },
      include: { shop: { include: { place: true } }, reorders: { orderBy: { createdAt: "desc" } } },
    }),
    db.trialRequest.count({ where: { brandId: user.organizationId, status: "SHIPPED" } }),
    db.product.findFirst({ where: { organizationId: user.organizationId, priceMxn: { not: null } }, orderBy: { createdAt: "asc" } }),
  ]);
  const defaultPrice = priced?.priceMxn ?? undefined;
  const pctNow = commissionPctFor(user.organization);

  const rows = received
    .map((t) => {
      const perf = { sentUnits: t.sentUnits, soldUnits: t.soldUnits, receivedAt: t.receivedAt, reorders: t.reorders.length };
      const type = splitList(t.shop.place?.types).map((x) => SHOP_TYPES[x]).find(Boolean) ?? "Otro";
      return { ...t, ...perf, orderList: t.reorders, type, result: classify(perf, now) };
    })
    .sort((a, b) => RESULT[a.result].rank - RESULT[b.result].rank || b.reorders - a.reorders);
  const total = summarize(rows);
  const byState = summarizeBy(rows, (r) => r.state);
  const byType = summarizeBy(rows, (r) => r.type);
  const pending = rows.flatMap((r) => r.orderList.filter((o) => o.status === "REQUESTED").map((o) => ({ ...o, shop: r.shop.name })));

  return (
    <div className="space-y-8">
      <div>
        <Link href="/panel" className="text-sm text-muted hover:text-ink">← Tu panel</Link>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight">¿Dónde se mueve tu producto?</h1>
        <p className="text-muted">
          De las pruebas que ya llegaron: cuánto vendió cada negocio y quién volvió a pedir.
          {inTransit > 0 && <> Tienes {inTransit} {inTransit === 1 ? "prueba" : "pruebas"} en camino.</>}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="card">
          <div className="text-sm text-muted">Pruebas entregadas</div>
          <div className="text-3xl font-extrabold tracking-tight">{total.received}</div>
          <div className="text-sm text-muted">{total.reported} ya reportaron ventas</div>
        </div>
        <div className="card">
          <div className="text-sm text-muted">Vendido de la prueba</div>
          <div className="text-3xl font-extrabold tracking-tight">{pct(total.sellThrough)}</div>
          <div className="text-sm text-muted">{total.sold} de {total.sent} piezas</div>
        </div>
        <div className="card">
          <div className="text-sm text-muted">Volvieron a pedir</div>
          <div className="text-3xl font-extrabold tracking-tight text-brand-400">{pct(total.reorderRate)}</div>
          <div className="text-sm text-muted">{total.reordered} de {total.received} negocios</div>
        </div>
      </div>

      {pending.length > 0 && (
        <section className="card space-y-2 border-brand-600">
          <h2 className="font-semibold">Recompras por entregar</h2>
          <p className="text-sm text-muted">Pon el precio por pieza al entregar. Mu9 se queda con el {pctNow}% de cada recompra (la prueba no paga comisión).</p>
          {pending.map((o) => (
            <form key={o.id} action={deliverReorder} className="flex flex-wrap items-center gap-3 border-t border-line pt-2">
              <input type="hidden" name="id" value={o.id} />
              <span><strong>{o.shop}</strong> pidió {o.units} piezas el {o.createdAt.toLocaleDateString("es-MX")}</span>
              {o.note && <span className="text-sm text-muted">“{o.note}”</span>}
              <input name="unitPrice" type="number" min={0.01} step="0.01" defaultValue={defaultPrice} placeholder="$ por pieza" className="input ml-auto w-32!" required />
              <button className="btn">Marcar entregada</button>
            </form>
          ))}
        </section>
      )}

      {rows.length === 0 ? (
        <p className="card text-muted">
          Aquí vas a ver qué negocios venden tu producto en cuanto marques tus pruebas como recibidas en{" "}
          <Link href="/panel/pruebas" className="underline">Solicitudes de prueba</Link>.
        </p>
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-2">
            {([["Por estado", byState], ["Por tipo de negocio", byType]] as const).map(([title, groups]) => (
              <section key={title} className="card space-y-2">
                <h2 className="font-semibold">{title}</h2>
                <table className="w-full text-left text-sm">
                  <thead className="text-muted">
                    <tr><th className="py-1"></th><th>Negocios</th><th>Vendido</th><th>Recompra</th></tr>
                  </thead>
                  <tbody>
                    {groups.map((g) => (
                      <tr key={g.name} className="border-t border-line">
                        <td className="py-1 font-medium">{g.name}</td>
                        <td>{g.received}</td>
                        <td>{pct(g.sellThrough)}</td>
                        <td>{pct(g.reorderRate)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            ))}
          </div>

          <section className="space-y-3">
            <h2 className="text-xl font-extrabold tracking-tight">Por negocio</h2>
            {rows.map((r) => {
              const sp = sellThrough(r);
              return (
                <div key={r.id} className="card space-y-3">
                  <div className="flex flex-wrap items-start gap-3">
                    <div>
                      <div className="text-lg font-semibold">{r.shop.name}</div>
                      <div className="text-sm text-muted">
                        {r.type} · {r.city}{r.state !== r.city ? `, ${r.state}` : ""} · recibió hace {daysSince(r.receivedAt, now)} días
                      </div>
                    </div>
                    <span className={`ml-auto rounded px-2 py-0.5 text-sm ${RESULT[r.result].tone}`}>{RESULT[r.result].label}</span>
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-sm">
                      <span>{r.soldUnits == null ? `Sin reporte de ventas (${r.sentUnits} piezas)` : `Vendió ${r.soldUnits} de ${r.sentUnits} piezas`}</span>
                      <span>{r.reorders} {r.reorders === 1 ? "recompra" : "recompras"}</span>
                    </div>
                    <div className="h-2 rounded bg-canvas">
                      <div className="h-2 rounded bg-brand-600" style={{ width: `${sp ?? 0}%` }} />
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <form action={reportSales} className="flex gap-2">
                      <input type="hidden" name="trialId" value={r.id} />
                      <input name="soldUnits" type="number" min={0} max={r.sentUnits || undefined} defaultValue={r.soldUnits ?? ""}
                        placeholder="Vendidas" className="input w-36!" required />
                      <button className="btn-secondary whitespace-nowrap">Guardar ventas</button>
                    </form>
                    <form action={addReorder} className="flex gap-2">
                      <input type="hidden" name="trialId" value={r.id} />
                      <input name="units" type="number" min={1} placeholder="Piezas" className="input w-28!" required />
                      <input name="unitPrice" type="number" min={0.01} step="0.01" defaultValue={defaultPrice} placeholder="$ por pieza" className="input w-32!" required />
                      <button className="btn-secondary whitespace-nowrap">Registrar recompra</button>
                    </form>
                    {r.phone && (
                      <a className="btn-secondary" target="_blank" rel="noreferrer"
                        href={`https://wa.me/52${r.phone}?text=${encodeURIComponent(`Hola ${r.contactName}, ¿cómo les ha ido con ${user.organization.name}? ¿Cuántas piezas llevan vendidas?`)}`}>
                        Preguntar por WhatsApp
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </section>
        </>
      )}
    </div>
  );
}
