import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { enviaEnabled, enviaLive, track, validSignature } from "@/lib/envia";
import { applyTracking } from "@/lib/shipping-labels";

/**
 * Avisos de Envia.com cuando un paquete se mueve (webhook tipo 3, "simpleTracking").
 * URL: https://mu9.mx/api/envia/webhook. Su "Signing secret" va en ENVIA_WEBHOOK_SECRET.
 * El aviso solo dice qué guía cambió: el detalle (ciudad, evento) se le pregunta a Envia.
 */
export async function POST(req: NextRequest) {
  const secret = process.env.ENVIA_WEBHOOK_SECRET;
  if (!secret || !enviaEnabled()) return NextResponse.json({ error: "Falta ENVIA_WEBHOOK_SECRET o ENVIA_TOKEN en Vercel" }, { status: 503 });
  const body = await req.text();
  const h = (k: string) => req.headers.get(k) ?? "";
  if (!validSignature(secret, { timestamp: h("x-webhook-timestamp"), event: h("x-webhook-event"), signature: h("x-webhook-signature") }, body)) {
    return NextResponse.json({ error: "Firma inválida" }, { status: 400 });
  }
  let data: { trackingNumber?: unknown; status?: unknown; status_description?: unknown; location?: unknown } | undefined;
  try {
    data = JSON.parse(body).data;
  } catch {
    return NextResponse.json({ error: "Cuerpo inválido" }, { status: 400 });
  }
  const guia = typeof data?.trackingNumber === "string" ? data.trackingNumber : null;
  const label = guia ? await db.shippingLabel.findFirst({ where: { trackingNumber: guia, status: "ACTIVE", live: enviaLive() }, select: { id: true } }) : null;
  if (label && guia) {
    const text = (v: unknown) => (typeof v === "string" ? v : undefined);
    const row = (await track([guia], 4_000).catch(() => [])).find((r) => r.trackingNumber === guia);
    const status = row?.status ?? text(data?.status);
    if (status) {
      await applyTracking(label.id, { status, eventHistory: row?.eventHistory ?? [{ description: text(data?.status_description), location: text(data?.location) }] });
      await db.shippingLabel.update({ where: { id: label.id }, data: { syncedAt: new Date() } });
    }
  }
  return NextResponse.json({ received: true });
}
