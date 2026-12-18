import type Stripe from "stripe";
import { db } from "@/lib/db";
import { stripe } from "@/lib/stripe";
import { SUBSCRIPTION_MXN, mxn } from "@/lib/commission";

/**
 * Cobro de Mu9 a las marcas con Stripe Billing.
 *
 * - Suscripción: la marca da de alta su tarjeta en la página segura de Stripe (Checkout en modo
 *   "subscription") y Stripe le cobra $300 (MU9_SUBSCRIPTION_MXN) cada mes en automático.
 * - Comisión: cada recompra entregada se agrega como renglón (invoice item) a la próxima factura de la
 *   suscripción, así la marca recibe un solo cargo al mes: suscripción + comisiones del periodo.
 * - Stripe avisa a /api/stripe/webhook cuando cambia la suscripción (pagó, falló el pago, canceló) y
 *   ahí se actualiza Organization.subscriptionStatus. Mu9 nunca ve ni guarda el número de tarjeta.
 */

type Brand = { id: string; name: string; stripeCustomerId: string | null };

const STATUS: Record<string, string> = {
  active: "ACTIVE",
  trialing: "ACTIVE",
  past_due: "PAST_DUE",
  unpaid: "PAST_DUE",
  incomplete: "PAST_DUE",
  paused: "PAST_DUE",
  canceled: "CANCELED",
  incomplete_expired: "CANCELED",
};

/** Una suscripción "viva" (que todavía cobra): la que ya no lo hace se puede volver a contratar. */
export const isLiveStatus = (s: string) => s === "ACTIVE" || s === "PAST_DUE";

async function ensureBrandCustomer(brand: Brand, email: string): Promise<string> {
  if (brand.stripeCustomerId) return brand.stripeCustomerId;
  const created = await stripe().customers.create({
    name: brand.name,
    email,
    description: `Marca en Mu9`,
    metadata: { mu9BrandId: brand.id },
  });
  await db.organization.update({ where: { id: brand.id }, data: { stripeCustomerId: created.id } });
  return created.id;
}

/** Página de Stripe para contratar la suscripción mensual con tarjeta. */
export async function subscriptionCheckoutUrl(brand: Brand, email: string, returnUrl: string, cancelUrl: string): Promise<string> {
  const customer = await ensureBrandCustomer(brand, email);
  const session = await stripe().checkout.sessions.create({
    mode: "subscription",
    customer,
    locale: "es-419",
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: "mxn",
          unit_amount: Math.round(SUBSCRIPTION_MXN * 100),
          recurring: { interval: "month" },
          product_data: { name: "Mu9 · suscripción mensual", description: "Anuncia tu marca en Mu9. Las comisiones por recompra se suman a este cobro." },
        },
      },
    ],
    success_url: `${returnUrl}${returnUrl.includes("?") ? "&" : "?"}session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: cancelUrl,
    client_reference_id: brand.id,
    metadata: { mu9BrandId: brand.id },
    subscription_data: { description: `Suscripción de ${brand.name} en Mu9`, metadata: { mu9BrandId: brand.id } },
  });
  if (!session.url) throw new Error("Stripe no regresó la página de pago");
  return session.url;
}

/** Portal de Stripe donde la marca cambia su tarjeta, ve sus facturas o cancela. */
export async function billingPortalUrl(customerId: string, returnUrl: string): Promise<string> {
  const session = await stripe().billingPortal.sessions.create({ customer: customerId, return_url: returnUrl, locale: "es-419" });
  return session.url;
}

/** Copia a la base el estado de una suscripción de Stripe. */
export async function syncSubscription(sub: Stripe.Subscription): Promise<string | null> {
  const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
  const brand =
    (await db.organization.findUnique({ where: { stripeCustomerId: customerId } })) ??
    (sub.metadata?.mu9BrandId ? await db.organization.findUnique({ where: { id: sub.metadata.mu9BrandId } }) : null);
  if (!brand || brand.kind !== "BRAND") return null;
  // Si la marca tiene otra suscripción viva, una vieja cancelada no la debe tapar.
  if (brand.stripeSubscriptionId && brand.stripeSubscriptionId !== sub.id && STATUS[sub.status] === "CANCELED" && isLiveStatus(brand.subscriptionStatus)) return brand.id;
  const periodEnd = sub.items.data.reduce<number | null>((n, i) => (i.current_period_end && (!n || i.current_period_end < n) ? i.current_period_end : n), null);
  const cancelAt = sub.cancel_at ?? null;
  await db.organization.update({
    where: { id: brand.id },
    data: {
      stripeCustomerId: customerId,
      stripeSubscriptionId: sub.id,
      subscriptionStatus: STATUS[sub.status] ?? "PAST_DUE",
      subscriptionPeriodEnd: periodEnd ? new Date(periodEnd * 1000) : null,
      subscriptionCancelAt: cancelAt ? new Date(cancelAt * 1000) : null,
    },
  });
  if (isLiveStatus(STATUS[sub.status] ?? "")) await billPendingCommissions(brand.id);
  return brand.id;
}

/** Al volver de Stripe: lee la sesión y deja la suscripción al día sin esperar el aviso del webhook. */
export async function finishSubscriptionCheckout(brandId: string, sessionId: string): Promise<boolean> {
  if (!/^cs_[A-Za-z0-9_]+$/.test(sessionId)) return false;
  const session = await stripe().checkout.sessions.retrieve(sessionId, { expand: ["subscription"] });
  if (session.mode !== "subscription" || session.client_reference_id !== brandId) return false;
  const sub = session.subscription;
  if (!sub || typeof sub === "string") return false;
  return (await syncSubscription(sub)) === brandId;
}

/**
 * Agrega a la próxima factura de la marca la comisión de cada recompra entregada que no se ha cobrado.
 * Solo con suscripción viva (si no, la comisión espera). La llave de idempotencia es la recompra, así
 * aunque esto corra dos veces a la vez Stripe crea un solo renglón por recompra.
 */
export async function billPendingCommissions(brandId: string): Promise<number> {
  const brand = await db.organization.findUnique({ where: { id: brandId } });
  if (!brand?.stripeCustomerId || !brand.stripeSubscriptionId || !isLiveStatus(brand.subscriptionStatus)) return 0;
  const pending = await db.reorder.findMany({
    where: { status: "DELIVERED", stripeInvoiceItemId: null, commissionMxn: { gt: 0 }, trial: { brandId } },
    include: { trial: { include: { shop: { select: { name: true } } } } },
    orderBy: { deliveredAt: "asc" },
  });
  let n = 0;
  for (const r of pending) {
    const item = await stripe().invoiceItems.create(
      {
        customer: brand.stripeCustomerId,
        subscription: brand.stripeSubscriptionId,
        currency: "mxn",
        amount: Math.round((r.commissionMxn ?? 0) * 100),
        description: `Comisión ${r.commissionPct}% · ${r.units} pzas a ${r.trial.shop.name}${r.unitPriceMxn ? ` (${mxn(r.unitPriceMxn)} c/u)` : ""}`,
        metadata: { mu9ReorderId: r.id, mu9BrandId: brandId },
      },
      { idempotencyKey: `mu9-comision-${r.id}` },
    );
    await db.reorder.update({ where: { id: r.id }, data: { stripeInvoiceItemId: item.id, billedAt: new Date() } });
    n++;
  }
  return n;
}

/** Igual que billPendingCommissions, pero sin romper la acción que lo llamó si Stripe falla. */
export async function billPendingCommissionsQuietly(brandId: string): Promise<void> {
  if (!process.env.STRIPE_SECRET_KEY) return;
  await billPendingCommissions(brandId).catch((e) => console.error("Stripe: no se pudo agregar la comisión", e));
}
