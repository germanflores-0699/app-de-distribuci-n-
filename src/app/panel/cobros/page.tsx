import Link from "next/link";
import { db } from "@/lib/db";
import { requireBrand } from "@/lib/auth";
import { Stat } from "@/components/ui";
import { stripeEnabled } from "@/lib/stripe";
import { startSubscription, openBillingPortal, publishProduct, unpublishProduct } from "./actions";
import { onboardingStatus, type OnboardingStatus } from "@/lib/connect";
import { perPieceCommission, commissionPctFor, isMonthKey, monthKey, monthLabel, monthRange, mxn, statement } from "@/lib/commission";

/** La cuenta de la marca con Mu9: recompras entregadas del mes, comisión y suscripción. */
const NOTICE: Record<string, [string, string]> = {
  listo: ["¡Listo! Tu suscripción quedó activa. Stripe te cobrará cada mes en automático.", "bg-emerald-400/10 text-emerald-200 ring-emerald-400/20"],
  revisando: ["Stripe está confirmando tu pago. En unos minutos se verá aquí.", "bg-amber-400/10 text-amber-200 ring-amber-400/20"],
  error: ["No se pudo abrir la página de pago. Intenta de nuevo.", "bg-red-500/10 text-red-300 ring-red-400/20"],
  "sin-stripe": ["El pago con tarjeta todavía no está conectado en Mu9.", "bg-amber-400/10 text-amber-200 ring-amber-400/20"],
};

const SUB_LABEL: Record<string, [string, string]> = {
  TRIAL: ["Sin activar", "text-muted"],
  ACTIVE: ["Activa", "text-emerald-300"],
  PAST_DUE: ["Pago pendiente", "text-amber-300"],
  CANCELED: ["Cancelada", "text-red-300"],
};

const day = (d: Date) => d.toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric" });

const STRIPE_NOTICE: Record<string, [string, string]> = {
  volvio: ["Volviste de Stripe. Abajo ves si ya puedes recibir pagos.", "bg-sky-400/10 text-sky-200 ring-sky-400/20"],
  error: ["No se pudo abrir Stripe. Intenta de nuevo en un momento.", "bg-red-500/10 text-red-300 ring-red-400/20"],
};

export default async function BillingPage({ searchParams }: { searchParams: Promise<{ mes?: string; pago?: string; stripe?: string; tienda?: string }> }) {
  const user = await requireBrand();
  const { mes, pago, stripe: stripeParam, tienda } = await searchParams;
  const org = user.organization;
  const stripeOn = stripeEnabled();
  // Estado del onboarding de Connect: siempre se le pregunta a Stripe (no se guarda en la base).
  let connect: OnboardingStatus | null = null;
  let connectError = false;
  if (stripeOn && org.stripeAccountId) {
    connect = await onboardingStatus(org.stripeAccountId).catch((e) => {
      console.error("Stripe: no se pudo leer la cuenta", e);
      connectError = true;
      return null;
    });
  }
  const products = await db.product.findMany({
    where: { organizationId: org.id },
    select: { id: true, name: true, priceMxn: true, inStore: true },
    orderBy: { createdAt: "desc" },
  });
  const stripeNotice = stripeParam ? STRIPE_NOTICE[stripeParam] : null;
  const storeNotice: [string, string] | null = tienda
    ? tienda === "ok"
      ? ["Listo: tu producto ya está en la tienda.", "bg-emerald-400/10 text-emerald-200 ring-emerald-400/20"]
      : tienda === "quitado"
        ? ["Quitaste el producto de la tienda.", "bg-sky-400/10 text-sky-200 ring-sky-400/20"]
        : [tienda.slice(0, 160), "bg-amber-400/10 text-amber-200 ring-amber-400/20"]
    : null;
  const live = (org.subscriptionStatus === "ACTIVE" || org.subscriptionStatus === "PAST_DUE") && !!org.stripeSubscriptionId;
  const notice = pago ? NOTICE[pago] : null;
  const [subLabel, subColor] = SUB_LABEL[org.subscriptionStatus] ?? [org.subscriptionStatus, "text-muted"];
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

      {notice && <p className={`rounded-2xl p-3 text-sm ring-1 ${notice[1]}`}>{notice[0]}</p>}

      {stripeNotice && <p className={`rounded-2xl p-3 text-sm ring-1 ${stripeNotice[1]}`}>{stripeNotice[0]}</p>}

      {/* Stripe Connect: la marca activa su cuenta para recibir el dinero de sus ventas en la tienda. */}
      <section className="card space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-xl font-extrabold tracking-tight">Recibe tus pagos con Stripe</h2>
          <span className={`text-sm font-bold ${connect?.readyToReceivePayments ? "text-emerald-300" : org.stripeAccountId ? "text-amber-300" : "text-muted"}`}>
            · {connect?.readyToReceivePayments ? "Lista para recibir pagos" : org.stripeAccountId ? (connect?.onboardingComplete ? "Stripe está revisando tus datos" : "Faltan datos") : "Sin activar"}
          </span>
        </div>
        <p className="text-sm text-muted">
          Cuando un cliente te compra en la tienda de Mu9, el pago llega a tu cuenta de Stripe menos la comisión de Mu9 ({commissionPctFor(org)}%) y la tarifa de Stripe.
          Para eso Stripe necesita tus datos y tu cuenta de banco. Los llenas en su página segura: Mu9 no los ve.
        </p>
        {connectError && <p className="text-sm text-red-300">No pudimos leer tu cuenta de Stripe en este momento.</p>}
        {connect && (
          <ul className="space-y-1 text-sm">
            <li>{connect.onboardingComplete ? "✓" : "○"} Datos entregados a Stripe{connect.requirementsStatus ? ` (${connect.requirementsStatus === "eventually_due" ? "pedirá más datos después" : connect.requirementsStatus === "past_due" ? "vencidos" : connect.requirementsStatus === "currently_due" ? "pendientes" : connect.requirementsStatus})` : ""}</li>
            <li>{connect.readyToReceivePayments ? "✓" : "○"} Cobros con tarjeta activos</li>
          </ul>
        )}
        {stripeOn ? (
          !connect?.readyToReceivePayments || !connect.onboardingComplete ? (
            <a href="/panel/cobros/stripe" className="btn">{org.stripeAccountId ? "Completar mis datos en Stripe" : "Activar cobros con Stripe"}</a>
          ) : null
        ) : (
          <p className="text-sm text-amber-200">Los pagos con Stripe se activan muy pronto.</p>
        )}
      </section>

      {/* Productos de la marca en la tienda: se crean en Stripe a nivel plataforma (MU9-APP). */}
      <section id="tienda" className="card space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-xl font-extrabold tracking-tight">Tus productos en la tienda</h2>
          <Link href="/tienda" className="ml-auto text-sm text-muted underline hover:text-ink">Ver la tienda</Link>
        </div>
        {storeNotice && <p className={`rounded-2xl p-3 text-sm ring-1 ${storeNotice[1]}`}>{storeNotice[0]}</p>}
        {products.length === 0 ? (
          <p className="text-sm text-muted">Todavía no tienes productos. <Link href="/panel/productos/nuevo" className="underline">Agrega uno</Link> con su precio.</p>
        ) : (
          <ul className="divide-y divide-line">
            {products.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-3 py-2">
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{p.name}</div>
                  <div className="text-xs text-muted">{p.priceMxn ? `${mxn(p.priceMxn)} por pieza` : "Sin precio"} · {p.inStore ? "A la venta" : "No está en la tienda"}</div>
                </div>
                {stripeOn && (
                  <div className="flex gap-2">
                    <form action={publishProduct}>
                      <input type="hidden" name="productId" value={p.id} />
                      <button className="btn-secondary btn-sm" disabled={!org.stripeAccountId}>{p.inStore ? "Actualizar precio" : "Vender en la tienda"}</button>
                    </form>
                    {p.inStore && (
                      <form action={unpublishProduct}>
                        <input type="hidden" name="productId" value={p.id} />
                        <button className="btn-secondary btn-sm">Quitar</button>
                      </form>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-xl font-extrabold tracking-tight">Tu suscripción</h2>
          <span className={`text-sm font-bold ${subColor}`}>· {subLabel}</span>
          <span className="ml-auto text-xs text-muted">Pago seguro con Stripe · Mu9 no guarda el número de tu tarjeta</span>
        </div>
        {live ? (
          <>
            <p className="text-sm text-muted">
              {mxn(st.subscriptionMxn)} al mes más la comisión de tus recompras entregadas, en un solo cargo a tu tarjeta.
              {org.subscriptionCancelAt
                ? ` Pediste cancelar: sigue activa hasta el ${day(org.subscriptionCancelAt)}.`
                : org.subscriptionPeriodEnd
                  ? ` Próximo cobro: ${day(org.subscriptionPeriodEnd)}.`
                  : ""}
              {org.subscriptionStatus === "PAST_DUE" && " Tu último pago no pasó: revisa tu tarjeta para no perder tu lugar en el mercado."}
            </p>
            <form action={openBillingPortal}>
              <button className="btn-secondary btn-sm">Cambiar tarjeta, ver facturas o cancelar</button>
            </form>
          </>
        ) : (
          <>
            <p className="text-sm text-muted">
              Activa tu suscripción de {mxn(st.subscriptionMxn)} al mes con tu tarjeta. Cada mes Stripe te cobra la suscripción más la comisión
              de las recompras que entregaste, en un solo cargo. Puedes cancelar cuando quieras.
            </p>
            {stripeOn ? (
              <form action={startSubscription}>
                <button className="btn">Activar con tarjeta</button>
              </form>
            ) : (
              <p className="text-sm text-amber-200">El pago con tarjeta se activa muy pronto.</p>
            )}
          </>
        )}
      </section>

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

      {!live && (
        <p className="rounded-2xl bg-amber-400/10 p-3 text-sm text-amber-200 ring-1 ring-amber-400/20">
          Por ahora es solo la cuenta: no se cobra nada hasta que actives tu suscripción. Las comisiones de antes se suman a tu primer cobro.
        </p>
      )}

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
                <tr><th className="p-3">Negocio</th><th>Fecha</th><th>Piezas</th><th>Precio</th><th>Venta</th><th>Comisión por pieza</th><th>Comisión</th><th className="pr-3">Cobro</th></tr>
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
                    <td>{s.commissionMxn != null ? `${mxn(s.commissionMxn)} (${s.commissionPct}%)` : "—"}</td>
                    <td className="pr-3 text-xs text-muted">{s.billedAt ? "En tu factura" : s.commissionMxn ? "Pendiente" : "—"}</td>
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
