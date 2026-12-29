import { NextResponse, type NextRequest } from "next/server";
import type Stripe from "stripe";
import { stripeClient } from "@/lib/stripe";
import { accountOf, billPendingCommissions, syncSubscription } from "@/lib/billing";
import { db } from "@/lib/db";
import { fulfillPaidLabel } from "@/lib/shipping-labels";

export const maxDuration = 60; // comprar una guía puede tardar

/**
 * Avisos de Stripe con eventos normales ("snapshot", v1). No son "thin": los de las cuentas
 * conectadas (v2) llegan a /api/stripe/webhook-cuentas.
 *
 * PENDIENTE (llenar): en Stripe → Developers → Webhooks → Add destination, "Your account",
 * payload "Snapshot", URL https://mu9.mx/api/stripe/webhook, con estos eventos:
 *   checkout.session.completed, customer.subscription.created, customer.subscription.updated,
 *   customer.subscription.deleted, invoice.paid, invoice.payment_failed, payment_method.attached,
 *   payment_method.detached, customer.updated, customer.tax_id.created, customer.tax_id.deleted,
 *   customer.tax_id.updated, billing_portal.configuration.created,
 *   billing_portal.configuration.updated, billing_portal.session.created
 * y su "Signing secret" (whsec_...) va en STRIPE_WEBHOOK_SECRET.
 */
export async function POST(req: NextRequest) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret || !process.env.STRIPE_SECRET_KEY) {
    return NextResponse.json({ error: "Falta STRIPE_WEBHOOK_SECRET o STRIPE_SECRET_KEY en Vercel" }, { status: 503 });
  }
  const body = await req.text();
  let event: Stripe.Event;
  try {
    // Verifica la firma: solo Stripe puede mandar estos avisos.
    event = await stripeClient().webhooks.constructEventAsync(body, req.headers.get("stripe-signature") ?? "", secret);
  } catch {
    return NextResponse.json({ error: "Firma inválida" }, { status: 400 });
  }

  switch (event.type) {
    // Suscripciones: alta, cambio de plan o de cantidad (items.data[0].price / quantity), pausa
    // (pause_collection), cancelación al final del periodo (cancel_at_period_end), reactivación y baja.
    // syncSubscription guarda el estado en la marca (Organization.subscriptionStatus).
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted":
      await syncSubscription(event.data.object);
      break;

    case "checkout.session.completed": {
      const s = event.data.object;
      if (s.metadata?.mu9LabelId) {
        await fulfillPaidLabel(s.id); // el comercio pagó el envío de su prueba: comprar la guía
        break;
      }
      if (s.mode === "subscription" && typeof s.subscription === "string") {
        await syncSubscription(await stripeClient().subscriptions.retrieve(s.subscription));
      } else if (s.mode === "payment") {
        // Las ventas de la tienda son cargos directos en la cuenta de la marca: sus avisos llegan con
        // "Connected accounts" (event.account = acct_...). Para recibirlos, en el destino de webhooks
        // elige también "Connected accounts".
        // TODO: cuando la tienda arme pedidos en Mu9, guardar aquí el pedido (s.id, s.metadata.mu9ProductId).
        console.info("Tienda Mu9: pago completado", s.id, s.metadata?.mu9ProductId, s.amount_total);
      }
      break;
    }

    // Facturas: el estado nuevo de la suscripción (activa / pago pendiente) llega en
    // customer.subscription.updated; aquí se suben comisiones que hayan quedado sin cobrar.
    case "invoice.paid":
    case "invoice.payment_failed": {
      const account = accountOf(event.data.object);
      const brand = account ? await db.organization.findUnique({ where: { stripeAccountId: account }, select: { id: true } }) : null;
      if (brand) await billPendingCommissions(brand.id);
      break;
    }

    // Tarjeta agregada o quitada, tarjeta predeterminada nueva (invoice_settings.default_payment_method)
    // o datos fiscales (RFC) de la marca. Mu9 no guarda tarjetas ni RFC de Stripe: solo se registra.
    // Nunca usar el correo de facturación como usuario para entrar.
    case "payment_method.attached":
    case "payment_method.detached":
    case "customer.updated":
    case "customer.tax_id.created":
    case "customer.tax_id.deleted":
    case "customer.tax_id.updated":
      console.info("Stripe:", event.type, event.data.object.id);
      break;

    // Portal de facturación: cambios de su configuración y sesiones abiertas. Solo se registran.
    case "billing_portal.configuration.created":
    case "billing_portal.configuration.updated":
    case "billing_portal.session.created":
      console.info("Stripe:", event.type, event.data.object.id);
      break;
  }
  return NextResponse.json({ received: true });
}
