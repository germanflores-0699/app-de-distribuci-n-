import Stripe from "stripe";
import { db } from "@/lib/db";

/**
 * Tarjetas de los clientes con Stripe. Mu9 nunca ve ni guarda el número: la tarjeta se escribe en
 * la página segura de Stripe (Checkout en modo "setup", sin cobrar nada) y Stripe nos regresa solo
 * una referencia (payment method) con la marca, los últimos 4 dígitos y el vencimiento.
 *
 * Llave: STRIPE_SECRET_KEY (sk_test_... para pruebas, sk_live_... en producción). Sin ella, la base
 * de clientes funciona igual y el botón de tarjeta avisa que falta conectar Stripe.
 *
 * Después: cobrar con esa tarjeta en nombre de la marca y que Mu9 se quede su comisión en automático
 * (Stripe Connect, cargo con `application_fee_amount`).
 */
export const stripeEnabled = () => Boolean(process.env.STRIPE_SECRET_KEY);

/** Error claro cuando falta configurar una llave de Stripe en Vercel (o en .env en local). */
export class StripeConfigError extends Error {
  constructor(variable: string, help: string) {
    super(`Falta ${variable}. ${help}`);
    this.name = "StripeConfigError";
  }
}

let client: Stripe | null = null;
/**
 * El "Stripe Client": TODAS las llamadas a Stripe de Mu9 pasan por aquí.
 *
 * PENDIENTE (llenar): STRIPE_SECRET_KEY = la Secret key de la cuenta MU9-APP
 * (Stripe → Developers → API keys). sk_live_... para cobrar de verdad, sk_test_... para probar.
 * No hace falta fijar la versión de la API: el SDK usa la suya (2026-12-16 o la que traiga el paquete).
 */
export function stripeClient(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new StripeConfigError("STRIPE_SECRET_KEY", "Pégala en Vercel → Settings → Environment Variables (Stripe → Developers → API keys → Secret key).");
  // STRIPE_API_BASE solo sirve para pruebas locales contra un Stripe falso (ej. http://localhost:12111).
  const base = process.env.STRIPE_API_BASE ? new URL(process.env.STRIPE_API_BASE) : null;
  client ??= new Stripe(
    key,
    base ? { host: base.hostname, port: Number(base.port) || undefined, protocol: base.protocol.replace(":", "") as "http" | "https" } : undefined,
  );
  return client;
}

type CustomerForCard = {
  id: string;
  brandId: string;
  name: string;
  email: string | null;
  phone: string | null;
  stripeCustomerId: string | null;
};

/** Cliente en Stripe para este cliente de la marca (se crea la primera vez). */
async function ensureStripeCustomer(c: CustomerForCard, brandName: string): Promise<string> {
  if (c.stripeCustomerId) return c.stripeCustomerId;
  const created = await stripeClient().customers.create({
    name: c.name,
    ...(c.email ? { email: c.email } : {}),
    ...(c.phone ? { phone: c.phone } : {}),
    description: `Cliente de ${brandName} en Mu9`,
    metadata: { mu9CustomerId: c.id, mu9BrandId: c.brandId },
  });
  await db.customer.update({ where: { id: c.id }, data: { stripeCustomerId: created.id } });
  return created.id;
}

/**
 * Abre la página de Stripe para guardar una tarjeta. `returnUrl` recibe `?session_id=...` al terminar;
 * ahí se llama a `finishCardSetup`.
 */
export async function cardSetupUrl(c: CustomerForCard, brandName: string, returnUrl: string, cancelUrl: string): Promise<string> {
  const customer = await ensureStripeCustomer(c, brandName);
  const sep = returnUrl.includes("?") ? "&" : "?";
  const session = await stripeClient().checkout.sessions.create({
    mode: "setup",
    currency: "mxn",
    customer,
    locale: "es-419",
    success_url: `${returnUrl}${sep}session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: cancelUrl,
    metadata: { mu9CustomerId: c.id, mu9BrandId: c.brandId },
    setup_intent_data: { description: `Tarjeta de ${c.name} para ${brandName} (Mu9)`, metadata: { mu9CustomerId: c.id } },
  });
  if (!session.url) throw new Error("Stripe no regresó la página de la tarjeta");
  return session.url;
}

/**
 * Lee lo que guardó Stripe y deja en la base solo lo que se puede mostrar. Revisa que la sesión sea
 * de este cliente, para que nadie pueda pegar la tarjeta de otro con un link cambiado.
 */
export async function finishCardSetup(customerId: string, sessionId: string): Promise<boolean> {
  const c = await db.customer.findUnique({ where: { id: customerId } });
  if (!c?.stripeCustomerId || !/^cs_[A-Za-z0-9_]+$/.test(sessionId)) return false;
  const session = await stripeClient().checkout.sessions.retrieve(sessionId, { expand: ["setup_intent.payment_method"] });
  const sessionCustomer = typeof session.customer === "string" ? session.customer : session.customer?.id;
  if (session.status !== "complete" || sessionCustomer !== c.stripeCustomerId || session.metadata?.mu9CustomerId !== c.id) return false;
  const intent = session.setup_intent;
  if (!intent || typeof intent === "string" || intent.status !== "succeeded") return false;
  const pm = intent.payment_method;
  if (!pm || typeof pm === "string" || !pm.card) return false;
  if (pm.id === c.paymentMethodId) return true; // ya estaba guardada (recargaron la página)

  await stripeClient().customers.update(c.stripeCustomerId, { invoice_settings: { default_payment_method: pm.id } });
  // La tarjeta anterior se quita de Stripe: cada cliente tiene una sola tarjeta en Mu9 por ahora.
  if (c.paymentMethodId) await stripeClient().paymentMethods.detach(c.paymentMethodId).catch(() => null);
  await db.customer.update({
    where: { id: c.id },
    data: {
      paymentMethodId: pm.id,
      cardBrand: pm.card.brand,
      cardLast4: pm.card.last4,
      cardExpMonth: pm.card.exp_month,
      cardExpYear: pm.card.exp_year,
      cardAddedAt: new Date(),
    },
  });
  return true;
}

/** Quita la tarjeta en Stripe y en la base. */
export async function removeCard(customerId: string): Promise<void> {
  const c = await db.customer.findUnique({ where: { id: customerId } });
  if (!c?.paymentMethodId) return;
  if (stripeEnabled()) await stripeClient().paymentMethods.detach(c.paymentMethodId).catch(() => null);
  await db.customer.update({
    where: { id: c.id },
    data: { paymentMethodId: null, cardBrand: null, cardLast4: null, cardExpMonth: null, cardExpYear: null, cardAddedAt: null },
  });
}
