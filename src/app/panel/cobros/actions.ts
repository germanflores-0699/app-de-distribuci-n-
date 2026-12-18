"use server";

import { redirect } from "next/navigation";
import { requireBrand } from "@/lib/auth";
import { baseUrl } from "@/lib/share";
import { stripeEnabled } from "@/lib/stripe";
import { billingPortalUrl, isLiveStatus, subscriptionCheckoutUrl } from "@/lib/billing";

/** La marca contrata la suscripción: va a la página segura de Stripe a poner su tarjeta. */
export async function startSubscription() {
  const user = await requireBrand();
  if (!stripeEnabled()) redirect("/panel/cobros?pago=sin-stripe");
  if (isLiveStatus(user.organization.subscriptionStatus) && user.organization.stripeSubscriptionId) redirect("/panel/cobros");
  const base = await baseUrl();
  let url: string;
  try {
    url = await subscriptionCheckoutUrl(user.organization, user.email, `${base}/panel/cobros/listo`, `${base}/panel/cobros`);
  } catch (e) {
    console.error("Stripe: no se pudo abrir el pago de la suscripción", e);
    redirect("/panel/cobros?pago=error");
  }
  redirect(url);
}

/** Portal de Stripe: cambiar tarjeta, ver facturas, cancelar. */
export async function openBillingPortal() {
  const user = await requireBrand();
  if (!stripeEnabled() || !user.organization.stripeCustomerId) redirect("/panel/cobros");
  let url: string;
  try {
    url = await billingPortalUrl(user.organization.stripeCustomerId, `${await baseUrl()}/panel/cobros`);
  } catch (e) {
    console.error("Stripe: no se pudo abrir el portal", e);
    redirect("/panel/cobros?pago=error");
  }
  redirect(url);
}
