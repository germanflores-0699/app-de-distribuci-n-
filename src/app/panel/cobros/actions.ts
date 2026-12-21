"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { publishToStore, unpublishFromStore } from "@/lib/store";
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

/** Portal de facturación de Stripe: cambiar tarjeta, ver facturas, cancelar. */
export async function openBillingPortal() {
  const user = await requireBrand();
  if (!stripeEnabled() || !user.organization.stripeAccountId) redirect("/panel/cobros");
  let url: string;
  try {
    url = await billingPortalUrl(user.organization.stripeAccountId, `${await baseUrl()}/panel/cobros`);
  } catch (e) {
    console.error("Stripe: no se pudo abrir el portal", e);
    redirect("/panel/cobros?pago=error");
  }
  redirect(url);
}

/** Publica (o actualiza) un producto de la marca en la tienda de Mu9: lo crea en Stripe con su precio. */
export async function publishProduct(form: FormData) {
  const user = await requireBrand();
  const product = await db.product.findFirst({ where: { id: String(form.get("productId")), organizationId: user.organizationId } });
  if (!product) redirect("/panel/cobros");
  let reason: string | null;
  try {
    reason = await publishToStore(product, user.organization);
  } catch (e) {
    console.error("Stripe: no se pudo publicar el producto", e);
    reason = "Stripe no respondió. Intenta de nuevo.";
  }
  revalidatePath("/tienda");
  redirect(`/panel/cobros?${new URLSearchParams(reason ? { tienda: reason } : { tienda: "ok" })}#tienda`);
}

/** Quita el producto de la tienda (se archiva en Stripe). */
export async function unpublishProduct(form: FormData) {
  const user = await requireBrand();
  const product = await db.product.findFirst({ where: { id: String(form.get("productId")), organizationId: user.organizationId } });
  if (product?.stripeProductId) {
    await unpublishFromStore(product.stripeProductId).catch((e) => console.error("Stripe: no se pudo quitar el producto", e));
    await db.product.update({ where: { id: product.id }, data: { inStore: false } });
  }
  revalidatePath("/tienda");
  redirect("/panel/cobros?tienda=quitado#tienda");
}
