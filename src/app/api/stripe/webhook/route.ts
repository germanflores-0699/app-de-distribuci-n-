import { NextResponse, type NextRequest } from "next/server";
import type Stripe from "stripe";
import { stripe } from "@/lib/stripe";
import { billPendingCommissions, syncSubscription } from "@/lib/billing";
import { db } from "@/lib/db";

/**
 * Avisos de Stripe (webhook). En Stripe → Developers → Webhooks se da de alta
 * https://mu9.mx/api/stripe/webhook con estos eventos, y su "Signing secret" va en STRIPE_WEBHOOK_SECRET:
 * checkout.session.completed, customer.subscription.created, customer.subscription.updated,
 * customer.subscription.deleted, invoice.paid, invoice.payment_failed.
 */
export async function POST(req: NextRequest) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret || !process.env.STRIPE_SECRET_KEY) return NextResponse.json({ error: "Stripe no está configurado" }, { status: 503 });
  const body = await req.text();
  let event: Stripe.Event;
  try {
    event = await stripe().webhooks.constructEventAsync(body, req.headers.get("stripe-signature") ?? "", secret);
  } catch {
    return NextResponse.json({ error: "Firma inválida" }, { status: 400 });
  }

  switch (event.type) {
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted":
      await syncSubscription(event.data.object);
      break;
    case "checkout.session.completed": {
      const s = event.data.object;
      if (s.mode === "subscription" && typeof s.subscription === "string") await syncSubscription(await stripe().subscriptions.retrieve(s.subscription));
      break;
    }
    case "invoice.paid":
    case "invoice.payment_failed": {
      // El estado nuevo (activa o pago pendiente) llega en customer.subscription.updated; aquí solo
      // se aprovecha para subir comisiones que hayan quedado sin cobrar si Stripe falló antes.
      const customer = typeof event.data.object.customer === "string" ? event.data.object.customer : event.data.object.customer?.id;
      const brand = customer ? await db.organization.findUnique({ where: { stripeCustomerId: customer }, select: { id: true } }) : null;
      if (brand) await billPendingCommissions(brand.id);
      break;
    }
  }
  return NextResponse.json({ received: true });
}
