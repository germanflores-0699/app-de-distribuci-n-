import { db } from "@/lib/db";
import { stripeClient } from "@/lib/stripe";

/**
 * Stripe Connect para Mu9: cada MARCA es una cuenta conectada (Accounts v2).
 *
 * - Configuración elegida en el Dashboard de MU9-APP (Connect → Configuración de la plataforma):
 *   cargos DIRECTOS, Stripe responsable de las pérdidas (losses_collector = "stripe") y Stripe cobra sus
 *   tarifas a la marca (fees_collector = "stripe"). El cliente le paga a la cuenta de la marca; los
 *   reembolsos y contracargos salen de la marca y Stripe cubre lo que no se recupere. Mu9 se queda su
 *   comisión como application fee en cada cobro, sin riesgo de saldos negativos.
 * - La configuración "merchant" (con card_payments) deja que la marca acepte pagos con tarjeta.
 * - La configuración "customer" deja que la misma cuenta pague su suscripción mensual a Mu9
 *   (customer_account = acct_...), sin crear un "Customer" aparte.
 * - Mu9 guarda solo el acct_... de cada marca (Organization.stripeAccountId). El estado del onboarding
 *   SIEMPRE se le pregunta a Stripe en el momento (no se guarda en la base).
 *
 * Antes de usarlo, en el Dashboard de Stripe: Connect → empezar como plataforma, y activar Accounts v2.
 */

type Brand = { id: string; name: string; stripeAccountId: string | null };

/**
 * Crea la cuenta conectada de la marca (la primera vez) y guarda el acct_... en la base.
 * Solo se usan las propiedades que pide Stripe para este tipo de plataforma: nunca `type` arriba.
 */
export async function ensureBrandAccount(brand: Brand, contactEmail: string): Promise<string> {
  if (brand.stripeAccountId) return brand.stripeAccountId;
  const account = await stripeClient().v2.core.accounts.create({
    display_name: brand.name, // nombre de la marca en Mu9
    contact_email: contactEmail, // correo de quien entró a Mu9 con esa marca
    identity: { country: "mx" }, // las marcas de Mu9 son de México
    dashboard: "express", // la marca ve sus pagos en el Dashboard Express de Stripe
    defaults: {
      responsibilities: {
        fees_collector: "stripe", // Stripe le cobra sus tarifas a la marca; Mu9 recibe su comisión completa
        losses_collector: "stripe", // Stripe responde por saldos negativos (no Mu9)
      },
    },
    configuration: {
      customer: {}, // para cobrarle su suscripción a Mu9 con customer_account
      merchant: {
        capabilities: { card_payments: { requested: true } }, // aceptar pagos con tarjeta en la tienda (cargos directos)
      },
    },
    metadata: { mu9BrandId: brand.id },
  });
  await db.organization.update({ where: { id: brand.id }, data: { stripeAccountId: account.id } });
  return account.id;
}

/**
 * Link de onboarding de Stripe (Account Links v2). Es de un solo uso y caduca en minutos: se crea
 * cada vez que la marca toca el botón. `refreshUrl` se abre si caducó (ahí se genera uno nuevo).
 */
export async function onboardingLink(accountId: string, refreshUrl: string, returnUrl: string): Promise<string> {
  const link = await stripeClient().v2.core.accountLinks.create({
    account: accountId,
    use_case: {
      type: "account_onboarding",
      // Nota: la guía de Stripe trae `configurations: ["recipient"]`, pero la versión actual de la API
      // ya no acepta ese campo (el SDK 23 lo quitó): Stripe pide lo que falte de las configuraciones
      // que ya tiene la cuenta.
      account_onboarding: { refresh_url: refreshUrl, return_url: returnUrl },
    },
  });
  return link.url;
}

export type OnboardingStatus = {
  /** Ya puede cobrar sus ventas con tarjeta (card_payments activo). */
  readyToReceivePayments: boolean;
  /** Ya entregó todo lo que Stripe pide por ahora. */
  onboardingComplete: boolean;
  /** Estado más urgente de sus requisitos (currently_due, past_due, eventually_due) o null. */
  requirementsStatus: string | null;
};

/** Estado del onboarding, leído directo de Stripe (no de la base). */
export async function onboardingStatus(accountId: string): Promise<OnboardingStatus> {
  const account = await stripeClient().v2.core.accounts.retrieve(accountId, { include: ["configuration.merchant", "requirements"] });
  const readyToReceivePayments = account.configuration?.merchant?.capabilities?.card_payments?.status === "active";
  const requirementsStatus = account.requirements?.summary?.minimum_deadline?.status ?? null;
  const onboardingComplete = requirementsStatus !== "currently_due" && requirementsStatus !== "past_due";
  return { readyToReceivePayments, onboardingComplete, requirementsStatus };
}
