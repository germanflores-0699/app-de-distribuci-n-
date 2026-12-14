import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/session";
import { finishCardSetup } from "@/lib/stripe";

/** Stripe regresa aquí después de que la marca guardó la tarjeta del cliente. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await currentUser();
  const back = new URL(`/panel/clientes/${id}`, req.nextUrl.origin);
  if (!user || user.organization.kind !== "BRAND") return NextResponse.redirect(new URL("/entrar", req.nextUrl.origin));
  const customer = await db.customer.findFirst({ where: { id, brandId: user.organizationId }, select: { id: true } });
  if (!customer) return NextResponse.redirect(new URL("/panel/clientes", req.nextUrl.origin));
  const ok = await finishCardSetup(id, req.nextUrl.searchParams.get("session_id") ?? "").catch((e) => {
    console.error("Stripe: no se pudo leer la tarjeta", e);
    return false;
  });
  back.searchParams.set("tarjeta", ok ? "lista" : "error");
  return NextResponse.redirect(back);
}
