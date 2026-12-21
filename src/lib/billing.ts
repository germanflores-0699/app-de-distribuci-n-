import type Stripe from "stripe";
import { db } from "@/lib/db";
import { stripeClient } from "@/lib/stripe";
import { ensureBrandAccount } from "@/lib/connect";
import { SUBSCRIPTION_MXN, mxn } from "@/lib/commission";

/**
 * Cobro de Mu9 a las marcas con Stripe Billing + Connect (Accounts v2).
 *
 * - Suscripción: se le cobra a la CUENTA CONECTADA de la marca (customer_account = acct_...). Con
 *   Accounts v2 la misma cuenta es a la vez la que recibe sus ventas y la que le paga a Mu9.
 * - Precio: STRIPE_SUBSCRIPTION_PRICE_ID (precio mensual creado en MU9-APP). Si falta, se arma el
 *   precio en el momento con MU9_SUBSCRIPTION_MXN ($300) para que funcione igual.
 * - Comisión de recompras registradas a mano: cada recompra entregada se agrega como renglón a la
 *   próxima factura de la suscripción (un solo cargo al mes). Las ventas de la tienda ya traen su
 *   comisión dentro del pago (application fee), así que no pasan por aquí.
 * - Stripe avisa a /api/stripe/webhook cuando cambia la suscripción y ahí se guarda el estado.
 */

type Brand = { id: string; name: string; stripeAccountId: string | null };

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

/** Renglón de la suscripción: el precio de MU9-APP si está configurado, o uno armado en el momento. */
function subscriptionLineItem(): Stripe.Checkout.SessionCreateParams.LineItem {
  // PENDIENTE (opcional): STRIPE_SUBSCRIPTION_PRICE_ID = price_... de "Mu9 · suscripción mensual".
  const price = process.env.STRIPE_SUBSCRIPTION_PRICE_ID;
  if (price) return { price, quantity: 1 };
  return {
    quantity: 1,
    price_data: {
      currency: "mxn",
      unit_amount: Math.round(SUBSCRIPTION_MXN * 100),
      recurring: { interval: "month" },
      product_data: { name: "Mu9 · suscripción mensual" },
    },
  };
}

/** Página de Stripe (Checkout hospedado) para que la marca contrate su suscripción con tarjeta. */
export async function subscriptionCheckoutUrl(brand: Brand, email: string, returnUrl: string, cancelUrl: string): Promise<string> {
  // La suscripción se cobra a la cuenta conectada de la marca; si aún no existe, se crea aquí.
  const account = await ensureBrandAccount(brand, email);
  const session = await stripeClient().checkout.sessions.create({
    customer_account: account, // acct_... de la marca (configuración "customer")
    mode: "subscription",
    locale: "es-419",
    line_items: [subscriptionLineItem()],
    success_url: `${returnUrl}${returnUrl.includes("?") ? "&" : "?"}session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: cancelUrl,
    client_reference_id: brand.id,
    metadata: { mu9BrandId: brand.id },
    subscription_data: { description: `Suscripción de ${brand.name} en Mu9`, metadata: { mu9BrandId: brand.id } },
  });
  if (!session.url) throw new Error("Stripe no regresó la página de pago");
  return session.url;
}

/** Portal de facturación de Stripe: cambiar tarjeta, ver facturas o cancelar. */
export async function billingPortalUrl(accountId: string, returnUrl: string): Promise<string> {
  const session = await stripeClient().billingPortal.sessions.create({ customer_account: accountId, return_url: returnUrl, locale: "es-419" });
  return session.url;
}

/** Cuenta de la marca a la que pertenece un objeto de Stripe (suscripción, factura, cliente). */
export function accountOf(obj: { customer_account?: string | null; metadata?: Stripe.Metadata | null }): string | null {
  return obj.customer_account ?? null;
}

/**
 * Copia a la base el estado de una suscripción de Stripe. Cubre altas, cambios de plan o cantidad,
 * pausas (pause_collection), cancelación al final del periodo (cancel_at_period_end / cancel_at) y bajas.
 */
export async function syncSubscription(sub: Stripe.Subscription): Promise<string | null> {
  const accountId = accountOf(sub);
  const brand =
    (accountId ? await db.organization.findUnique({ where: { stripeAccountId: accountId } }) : null) ??
    (sub.metadata?.mu9BrandId ? await db.organization.findUnique({ where: { id: sub.metadata.mu9BrandId } }) : null);
  if (!brand || brand.kind !== "BRAND") return null;
  // Si la marca tiene otra suscripción viva, una vieja cancelada no la debe tapar.
  if (brand.stripeSubscriptionId && brand.stripeSubscriptionId !== sub.id && STATUS[sub.status] === "CANCELED" && isLiveStatus(brand.subscriptionStatus)) return brand.id;
  // Pausada desde el portal: Stripe no cobra hasta pause_collection.resumes_at.
  const status = sub.pause_collection ? "PAST_DUE" : (STATUS[sub.status] ?? "PAST_DUE");
  const periodEnd = sub.items.data.reduce<number | null>((n, i) => (i.current_period_end && (!n || i.current_period_end < n) ? i.current_period_end : n), null);
  const cancelAt = sub.cancel_at ?? (sub.cancel_at_period_end ? periodEnd : null);
  await db.organization.update({
    where: { id: brand.id },
    data: {
      ...(accountId ? { stripeAccountId: accountId } : {}),
      stripeSubscriptionId: sub.id,
      subscriptionStatus: status,
      subscriptionPeriodEnd: periodEnd ? new Date(periodEnd * 1000) : null,
      subscriptionCancelAt: cancelAt ? new Date(cancelAt * 1000) : null,
    },
  });
  if (isLiveStatus(status)) await billPendingCommissions(brand.id);
  return brand.id;
}

/** Al volver de Stripe: lee la sesión y deja la suscripción al día sin esperar el aviso del webhook. */
export async function finishSubscriptionCheckout(brandId: string, sessionId: string): Promise<boolean> {
  if (!/^cs_[A-Za-z0-9_]+$/.test(sessionId)) return false;
  const session = await stripeClient().checkout.sessions.retrieve(sessionId, { expand: ["subscription"] });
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
  if (!brand?.stripeAccountId || !brand.stripeSubscriptionId || !isLiveStatus(brand.subscriptionStatus)) return 0;
  const pending = await db.reorder.findMany({
    where: { status: "DELIVERED", stripeInvoiceItemId: null, commissionMxn: { gt: 0 }, trial: { brandId } },
    include: { trial: { include: { shop: { select: { name: true } } } } },
    orderBy: { deliveredAt: "asc" },
  });
  let n = 0;
  for (const r of pending) {
    const item = await stripeClient().invoiceItems.create(
      {
        customer_account: brand.stripeAccountId,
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
