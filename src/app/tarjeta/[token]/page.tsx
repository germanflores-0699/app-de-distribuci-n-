import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { cardLabel } from "@/lib/customers";
import { stripeEnabled } from "@/lib/stripe";
import { Avatar, Icon } from "@/components/ui";
import { openStripe } from "./actions";

export const metadata: Metadata = { title: "Guarda tu tarjeta · Mu9", robots: { index: false } };

/** Link que la marca le manda a su cliente para que guarde su tarjeta él mismo. */
export default async function CardLinkPage({ params, searchParams }: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ lista?: string; error?: string }>;
}) {
  const { token } = await params;
  const sp = await searchParams;
  const c = await db.customer.findUnique({ where: { cardToken: token }, include: { brand: { select: { name: true } } } });
  if (!c) notFound();
  const card = cardLabel(c);

  return (
    <div className="mx-auto max-w-md space-y-6 py-6">
      <div className="card space-y-4">
        <div className="flex items-center gap-3">
          <Avatar name={c.brand.name} />
          <div>
            <p className="text-sm text-muted">{c.brand.name}</p>
            <h1 className="text-xl font-extrabold tracking-tight">Guarda tu tarjeta para tus pedidos</h1>
          </div>
        </div>
        {sp.lista ? (
          <div className="space-y-2 rounded-2xl bg-emerald-400/10 p-4 text-emerald-200 ring-1 ring-emerald-400/20">
            <p className="flex items-center gap-2 font-bold"><Icon name="check" className="h-5 w-5" /> ¡Listo, {c.name}!</p>
            <p className="text-sm">{card ? `${card} quedó guardada.` : "Tu tarjeta quedó guardada."} Ya puedes cerrar esta página.</p>
          </div>
        ) : (
          <>
            <p className="text-sm text-muted">
              Hola{c.contactName ? ` ${c.contactName}` : ""}. {c.brand.name} te pide tu tarjeta para cobrar tus próximos pedidos.
              La escribes en la página segura de Stripe: ni Mu9 ni {c.brand.name} ven el número, y hoy no se cobra nada.
            </p>
            {card && <p className="rounded-2xl bg-canvas p-3 text-sm">Ya tienes guardada: {card}. Si guardas otra, reemplaza a esta.</p>}
            {sp.error && <p className="rounded-2xl bg-red-500/10 p-3 text-sm text-red-300">No se pudo guardar. Intenta de nuevo.</p>}
            {stripeEnabled() ? (
              <form action={openStripe.bind(null, token)}>
                <button className="btn-brand w-full justify-center">Guardar mi tarjeta</button>
              </form>
            ) : (
              <p className="rounded-2xl bg-amber-400/10 p-3 text-sm text-amber-200">Este link todavía no está activo.</p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
