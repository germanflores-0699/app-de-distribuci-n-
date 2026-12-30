import Link from "next/link";
import { db } from "@/lib/db";
import { PAGE_SIZE, fmtDateTime, pageOf, requireAdmin } from "@/lib/admin";
import { mxn } from "@/lib/commission";
import { enviaEnabled, enviaLive } from "@/lib/envia";
import { carrierName, labelReference } from "@/lib/shipping-labels";
import { Header, Pager, td, th } from "../ui";
import { refundShop, resolveLabel } from "./actions";

const STATUS: Record<string, string> = {
  AWAITING: "Espera el pago", BUYING: "Comprando", ACTIVE: "Comprada", CANCELING: "Cancelando", CANCELED: "Cancelada", FAILED: "No se compró", UNKNOWN: "Por revisar",
};

/** Todas las guías compradas con el saldo de Mu9 en Envia.com: cuánto costó cada una y cuánto pagó el comercio. */
export default async function AdminLabels({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  await requireAdmin("/admin/guias");
  const page = pageOf((await searchParams).page);
  const [rows, total] = await Promise.all([
    db.shippingLabel.findMany({
      include: { brand: { select: { id: true, name: true } }, trial: { select: { trackingCode: true, city: true, shop: { select: { name: true } } } } },
      orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE,
    }),
    db.shippingLabel.count(),
  ]);
  const stuckBefore = new Date(Date.now() - 5 * 60_000);
  const mode = !enviaEnabled() ? "Apagadas: falta ENVIA_TOKEN en Vercel." : enviaLive() ? "Guías reales: cada compra descuenta tu saldo de Envia.com." : "Modo de prueba: solo tú las ves y no cuestan.";
  return (
    <div className="space-y-5">
      <Header title="Guías de paquetería" subtitle={`${mode} El envío lo paga el comercio con tarjeta.`} />
      <div className="card overflow-x-auto p-0!">
        <table className="w-full text-left text-sm">
          <thead className="text-muted"><tr><th className={th}>Marca</th><th className={th}>Para</th><th className={th}>Guía</th><th className={th}>Te costó</th><th className={th}>Estado</th><th className={th}>Pagó el comercio</th><th className={th}>Fecha</th></tr></thead>
          <tbody>
            {rows.map((l) => (
              <tr key={l.id} className="border-t border-line">
                <td className={td}><Link href={`/admin/cuentas/${l.brand.id}`} className="font-semibold hover:underline">{l.brand.name}</Link></td>
                <td className={td}>{l.trial.shop.name}<div className="text-xs text-muted">{l.trial.city}</div></td>
                <td className={td}>{l.carrier ? carrierName(l.carrier) : "—"} {l.trackingNumber}<div className="text-xs"><Link href={`/rastreo/${l.trial.trackingCode}`} className="underline">Rastreo</Link>{!l.live && <span className="ml-2 text-sky-300">de prueba</span>}</div></td>
                <td className={td}>{l.costMxn != null ? mxn(l.costMxn) : "—"}</td>
                <td className={td}>
                  {STATUS[l.status]}
                  {l.issue && <div className="max-w-64 text-xs text-amber-200">{l.issue}</div>}
                  {l.error && l.status !== "ACTIVE" && <div className="max-w-64 text-xs text-muted">{l.error}</div>}
                  {(l.status === "UNKNOWN" || (l.status === "BUYING" && l.createdAt < stuckBefore)) && (
                    <form action={resolveLabel} className="mt-2 space-y-2">
                      <input type="hidden" name="id" value={l.id} />
                      <p className="max-w-64 text-xs text-muted">Pagada, pero la paquetería no confirmó. Búscala en Envia.com con la referencia {labelReference(l.id)}.</p>
                      <input name="trackingNumber" placeholder="Número de guía" className="input py-1.5!" />
                      <div className="flex gap-2"><button name="to" value="bought" className="btn btn-sm">Sí se compró</button><button name="to" value="failed" className="btn-secondary btn-sm">No se compró</button></div>
                    </form>
                  )}
                </td>
                <td className={td}>
                  {l.paidMxn != null ? mxn(l.paidMxn) : "—"}
                  {l.refundedAt ? <div className="text-xs text-muted">Devuelto</div> : l.paidMxn != null && ["CANCELED", "FAILED"].includes(l.status) && (
                    <form action={refundShop} className="mt-1"><input type="hidden" name="id" value={l.id} /><p className="text-xs text-amber-200">Falta devolverlo</p><button className="btn-secondary btn-sm mt-1">Devolver</button></form>
                  )}
                </td>
                <td className={`${td} whitespace-nowrap`}>{fmtDateTime(l.createdAt)}</td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={7} className="p-6 text-center text-muted">Todavía no se compran guías.</td></tr>}
          </tbody>
        </table>
      </div>
      <Pager base="/admin/guias" params={{}} page={page} total={total} />
    </div>
  );
}
