import Link from "next/link";
import { stripeClient, stripeEnabled } from "@/lib/stripe";
import { mxn } from "@/lib/commission";

export const dynamic = "force-dynamic";

/** Stripe regresa aquí después de pagar (success_url con ?session_id=...). */
export default async function Thanks({ searchParams }: { searchParams: Promise<{ session_id?: string; cuenta?: string }> }) {
  const { session_id, cuenta } = await searchParams;
  let paid = false;
  let total: number | null = null;
  let item: string | null = null;
  if (stripeEnabled() && session_id && /^cs_[A-Za-z0-9_]+$/.test(session_id) && cuenta && /^acct_[A-Za-z0-9]+$/.test(cuenta)) {
    // Cargo directo: la sesión vive en la cuenta de la marca.
    const session = await stripeClient()
      .checkout.sessions.retrieve(session_id, { expand: ["line_items"] }, { stripeAccount: cuenta })
      .catch(() => null);
    if (session?.mode === "payment") {
      paid = session.payment_status === "paid";
      total = session.amount_total != null ? session.amount_total / 100 : null;
      const line = session.line_items?.data[0];
      item = line ? `${line.quantity} × ${line.description}` : null;
    }
  }
  return (
    <div className="mx-auto max-w-lg space-y-4 py-10 text-center">
      <h1 className="text-3xl font-extrabold tracking-tight">{paid ? "¡Gracias por tu compra!" : "Estamos confirmando tu pago"}</h1>
      {item && <p className="text-muted">{item}</p>}
      {total != null && <p className="text-2xl font-bold">{mxn(total)}</p>}
      <p className="text-sm text-muted">Stripe te manda el recibo a tu correo. La marca recibe tu pedido.</p>
      <Link href="/tienda" className="btn">Seguir comprando</Link>
    </div>
  );
}
