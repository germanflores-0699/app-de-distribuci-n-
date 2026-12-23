"use server";

import { redirect } from "next/navigation";
import { baseUrl } from "@/lib/share";
import { stripeEnabled } from "@/lib/stripe";
import { storeCheckoutUrl } from "@/lib/store";
import { onboardingStatus } from "@/lib/connect";
import { stripeClient } from "@/lib/stripe";

/** El cliente toca "Comprar": se abre el Checkout de Stripe (cargo directo en la cuenta de la marca, con comisión de Mu9). */
export async function buyProduct(form: FormData) {
  if (!stripeEnabled()) redirect("/tienda?error=sin-stripe");
  const stripeProductId = String(form.get("stripeProductId") ?? "");
  const quantity = Math.min(Math.max(Number(form.get("quantity")) || 1, 1), 99);
  if (!/^prod_[A-Za-z0-9]+$/.test(stripeProductId)) redirect("/tienda");
  const base = await baseUrl();
  let url: string;
  try {
    // La marca debe poder recibir transferencias; si no, Stripe rechazaría el cobro.
    const product = await stripeClient().products.retrieve(stripeProductId);
    const account = product.metadata?.stripeAccountId;
    if (!account || !(await onboardingStatus(account)).readyToReceivePayments) redirect("/tienda?error=marca");
    url = await storeCheckoutUrl(stripeProductId, quantity, `${base}/tienda/gracias`, `${base}/tienda`);
  } catch (e) {
    if (e && typeof e === "object" && "digest" in e) throw e; // el redirect de arriba
    console.error("Stripe: no se pudo abrir el pago de la tienda", e);
    redirect("/tienda?error=pago");
  }
  redirect(url);
}
