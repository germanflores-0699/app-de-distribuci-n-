import { NextResponse, type NextRequest } from "next/server";
import { currentUser } from "@/lib/session";
import { baseUrl } from "@/lib/share";
import { stripeEnabled } from "@/lib/stripe";
import { ensureBrandAccount, onboardingLink } from "@/lib/connect";

/**
 * "Activar cobros con Stripe" (onboarding de Connect).
 *
 * 1. Crea la cuenta conectada de la marca si todavía no tiene (y guarda su acct_...).
 * 2. Crea un Account Link nuevo y manda a la marca a la página de Stripe a llenar sus datos.
 * 3. Stripe la regresa a /panel/cobros?stripe=volvio (return_url). Si el link caducó, Stripe abre
 *    esta misma dirección (refresh_url) y aquí se genera otro.
 *
 * Es GET para que sirva como refresh_url; solo funciona con la sesión de la marca abierta.
 */
export async function GET(req: NextRequest) {
  const user = await currentUser();
  if (!user || user.organization.kind !== "BRAND") return NextResponse.redirect(new URL("/entrar", req.nextUrl.origin));
  const back = new URL("/panel/cobros", req.nextUrl.origin);
  if (!stripeEnabled()) {
    back.searchParams.set("pago", "sin-stripe");
    return NextResponse.redirect(back);
  }
  try {
    const base = await baseUrl();
    const accountId = await ensureBrandAccount(user.organization, user.email);
    const url = await onboardingLink(accountId, `${base}/panel/cobros/stripe`, `${base}/panel/cobros?stripe=volvio`);
    return NextResponse.redirect(url);
  } catch (e) {
    console.error("Stripe: no se pudo abrir el onboarding", e);
    back.searchParams.set("stripe", "error");
    return NextResponse.redirect(back);
  }
}
