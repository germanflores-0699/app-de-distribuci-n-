import { NextResponse, type NextRequest } from "next/server";
import { stripeClient } from "@/lib/stripe";
import { db } from "@/lib/db";
import { onboardingStatus } from "@/lib/connect";

/**
 * Avisos de las cuentas conectadas de las marcas (Accounts v2), con eventos "thin".
 *
 * Los requisitos de una cuenta pueden cambiar en cualquier momento (reguladores, redes de tarjetas,
 * bancos). Stripe avisa aquí y Mu9 revisa el estado de esa marca.
 *
 * PENDIENTE (llenar): en Stripe → Developers → Webhooks → Add destination:
 *   - Events from: "Connected accounts"   - Payload style (opciones avanzadas): "Thin"
 *   - Eventos: v2.core.account[requirements].updated y
 *              v2.core.account[configuration.recipient].capability_status_updated
 *   - URL: https://mu9.mx/api/stripe/webhook-cuentas
 * y su "Signing secret" (otro whsec_..., distinto al del otro webhook) va en STRIPE_CONNECT_WEBHOOK_SECRET.
 *
 * En local: stripe listen --thin-events 'v2.core.account[requirements].updated,v2.core.account[configuration.recipient].capability_status_updated' --forward-thin-to localhost:3000/api/stripe/webhook-cuentas
 */
export async function POST(req: NextRequest) {
  const secret = process.env.STRIPE_CONNECT_WEBHOOK_SECRET;
  if (!secret || !process.env.STRIPE_SECRET_KEY) {
    return NextResponse.json({ error: "Falta STRIPE_CONNECT_WEBHOOK_SECRET o STRIPE_SECRET_KEY en Vercel" }, { status: 503 });
  }
  const body = await req.text();
  const client = stripeClient();
  let notification;
  try {
    // 1. Verifica la firma y lee el aviso "thin" (solo trae el tipo y a qué cuenta se refiere).
    notification = client.parseEventNotification(body, req.headers.get("stripe-signature") ?? "", secret);
  } catch {
    return NextResponse.json({ error: "Firma inválida" }, { status: 400 });
  }

  // 2. Pide a Stripe el evento completo para saber qué cambió.
  const event = await client.v2.core.events.retrieve(notification.id);
  const accountId = "related_object" in notification && notification.related_object && "id" in notification.related_object ? notification.related_object.id : null;
  const brand = accountId ? await db.organization.findUnique({ where: { stripeAccountId: accountId }, select: { id: true, name: true } }) : null;

  // 3. Un manejador por tipo de evento.
  switch (event.type) {
    case "v2.core.account[requirements].updated": {
      // Stripe pide datos nuevos (o ya los recibió). El panel de la marca le muestra "Completar datos"
      // con el estado leído en vivo; aquí solo se deja constancia.
      if (accountId) {
        const st = await onboardingStatus(accountId);
        console.info("Stripe Connect: requisitos de", brand?.name ?? accountId, st.requirementsStatus);
        // TODO: avisarle a la marca por correo cuando st.requirementsStatus sea currently_due o past_due.
      }
      break;
    }
    case "v2.core.account[configuration.recipient].capability_status_updated": {
      // Cambió si la marca puede recibir el dinero de sus ventas (stripe_transfers).
      if (accountId) {
        const st = await onboardingStatus(accountId);
        console.info("Stripe Connect: transferencias de", brand?.name ?? accountId, st.readyToReceivePayments ? "activas" : "inactivas");
      }
      break;
    }
    default:
      console.info("Stripe Connect: evento sin manejar", event.type);
  }
  return NextResponse.json({ received: true });
}
