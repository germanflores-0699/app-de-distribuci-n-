import { NextResponse, type NextRequest } from "next/server";
import { fulfillPaidLabel } from "@/lib/shipping-labels";

export const maxDuration = 60; // aquí se compra la guía

/** Regreso de Stripe: confirma el pago y compra la guía (si el webhook no lo hizo ya). */
export async function GET(req: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  await fulfillPaidLabel(req.nextUrl.searchParams.get("session_id") ?? "").catch((e) => console.error("Envío: no se pudo confirmar el pago", e));
  // Location relativa: detrás de un proxy, el host interno no es el público.
  return new NextResponse(null, { status: 303, headers: { Location: `/envio/${encodeURIComponent(code)}?pago=1` } });
}
