import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { finishCardSetup } from "@/lib/stripe";

/** Stripe regresa aquí cuando el cliente guardó su tarjeta desde el link que le mandó la marca. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const back = new URL(`/tarjeta/${token}`, req.nextUrl.origin);
  const customer = await db.customer.findUnique({ where: { cardToken: token }, select: { id: true } });
  if (!customer) return NextResponse.redirect(back);
  const ok = await finishCardSetup(customer.id, req.nextUrl.searchParams.get("session_id") ?? "").catch((e) => {
    console.error("Stripe: no se pudo leer la tarjeta", e);
    return false;
  });
  back.searchParams.set(ok ? "lista" : "error", "1");
  return NextResponse.redirect(back);
}
