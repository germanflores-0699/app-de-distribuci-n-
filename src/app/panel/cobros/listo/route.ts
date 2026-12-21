import { NextResponse, type NextRequest } from "next/server";
import { currentUser } from "@/lib/session";
import { finishSubscriptionCheckout } from "@/lib/billing";

/** Stripe regresa aquí cuando la marca contrató su suscripción. */
export async function GET(req: NextRequest) {
  const user = await currentUser();
  if (!user || user.organization.kind !== "BRAND") return NextResponse.redirect(new URL("/entrar", req.nextUrl.origin));
  const back = new URL("/panel/cobros", req.nextUrl.origin);
  const ok = await finishSubscriptionCheckout(user.organizationId, req.nextUrl.searchParams.get("session_id") ?? "").catch((e) => {
    console.error("Stripe: no se pudo leer la suscripción", e);
    return false;
  });
  back.searchParams.set("pago", ok ? "listo" : "revisando");
  return NextResponse.redirect(back);
}
