"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/session";
import { isAdmin } from "@/lib/admin";
import { enviaLive } from "@/lib/envia";
import { baseUrl } from "@/lib/share";
import { buyTestLabel, currentQuotes, labelsAvailable, shippingCheckoutUrl } from "@/lib/shipping-labels";

/** El comercio eligió paquetería: va a la página segura de Stripe a pagar. */
export async function payShipping(form: FormData) {
  const code = String(form.get("code"));
  const page = `/envio/${encodeURIComponent(code)}`;
  const trial = await db.trialRequest.findUnique({ where: { trackingCode: code }, include: { labels: { where: { activeTrialId: { not: null } } } } });
  const label = trial?.labels[0];
  if (!trial || trial.status !== "APPROVED" || label?.status !== "AWAITING" || label.live !== enviaLive()) redirect(page);
  const user = await currentUser();
  if (!labelsAvailable(isAdmin(user?.email))) redirect(page);

  const { quotes } = await currentQuotes(label);
  const quote = quotes.find((q) => q.carrier === form.get("carrier") && q.service === form.get("service"));
  // El precio que vio tiene que ser el que se cobra: si cambió, se le enseña el nuevo antes de pagar.
  if (!quote || String(quote.priceMxn) !== form.get("price")) {
    revalidatePath(page);
    redirect(`${page}?aviso=precio`);
  }
  if (!enviaLive()) {
    await buyTestLabel(label, quote);
    redirect(page);
  }
  let url: string;
  try {
    url = await shippingCheckoutUrl(label, quote, trial.email, await baseUrl(), code);
  } catch (e) {
    console.error("Stripe: no se pudo abrir el pago del envío", e);
    redirect(`${page}?aviso=pago`);
  }
  redirect(url);
}
