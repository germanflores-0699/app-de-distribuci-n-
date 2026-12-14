"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { baseUrl } from "@/lib/share";
import { cardSetupUrl, stripeEnabled } from "@/lib/stripe";

/** El cliente abre su link y guarda su tarjeta en la página de Stripe. No necesita cuenta en Mu9. */
export async function openStripe(token: string) {
  const c = await db.customer.findUnique({ where: { cardToken: token }, include: { brand: { select: { name: true } } } });
  if (!c || !stripeEnabled()) redirect(`/tarjeta/${token}`);
  const base = await baseUrl();
  let url: string;
  try {
    url = await cardSetupUrl(c, c.brand.name, `${base}/tarjeta/${token}/listo`, `${base}/tarjeta/${token}`);
  } catch (e) {
    console.error("Stripe: no se pudo abrir la página de la tarjeta", e);
    redirect(`/tarjeta/${token}?error=1`);
  }
  redirect(url);
}
