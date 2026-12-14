import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireBrand } from "@/lib/auth";
import { baseUrl } from "@/lib/share";
import { STATE_NAMES } from "@/lib/geo";
import { mxn } from "@/lib/commission";
import { TRIAL_STATUS, whatsappLink } from "@/lib/trials";
import { SOURCES, cardExpired, cardLabel, isNew, stageOf } from "@/lib/customers";
import { stripeEnabled } from "@/lib/stripe";
import { Avatar, Icon, Stat } from "@/components/ui";
import { CopyLink } from "@/components/CopyLink";
import { CustomerForm } from "../customer-form";
import { deleteCard, deleteCustomer, startCardSetup, updateCustomer } from "../actions";
import { CardBadge, StageBadge } from "../ui";

const date = (d: Date | null | undefined) => (d ? d.toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" }) : "—");

const NOTICE: Record<string, [string, string]> = {
  lista: ["Tarjeta guardada en Stripe.", "bg-emerald-400/10 text-emerald-200 ring-emerald-400/20"],
  error: ["No se pudo guardar la tarjeta. Intenta de nuevo.", "bg-red-500/10 text-red-300 ring-red-400/20"],
  "sin-stripe": ["Falta conectar Stripe a Mu9 para guardar tarjetas.", "bg-amber-400/10 text-amber-200 ring-amber-400/20"],
};

export default async function CustomerPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tarjeta?: string; nuevo?: string }>;
}) {
  const user = await requireBrand();
  const { id } = await params;
  const sp = await searchParams;
  const c = await db.customer.findFirst({
    where: { id, brandId: user.organizationId },
    include: {
      shop: {
        select: {
          placeId: true,
          trialsAsShop: {
            where: { brandId: user.organizationId },
            orderBy: { createdAt: "desc" },
            include: { reorders: { orderBy: { createdAt: "desc" } } },
          },
        },
      },
    },
  });
  if (!c) notFound();
  const placeId = c.placeId ?? c.shop?.placeId ?? null;
  const contact = placeId
    ? await db.contactRequest.findUnique({
        where: { brandId_placeId: { brandId: user.organizationId, placeId } },
        include: { events: { orderBy: { createdAt: "desc" }, take: 20 } },
      })
    : null;

  const trials = c.shop?.trialsAsShop ?? [];
  const delivered = trials.flatMap((t) => t.reorders.filter((r) => r.status === "DELIVERED"));
  const lastOrderAt = delivered.reduce<Date | null>((m, o) => (o.deliveredAt && (!m || o.deliveredAt > m) ? o.deliveredAt : m), null);
  const trialReceivedAt = trials.reduce<Date | null>((m, t) => (t.receivedAt && (!m || t.receivedAt > m) ? t.receivedAt : m), null);
  const stage = stageOf({ stage: c.stage, lastOrderAt, trialReceivedAt });
  const spent = delivered.reduce((n, o) => n + (o.totalMxn ?? 0), 0);
  const card = cardLabel(c);
  const expired = cardExpired(c.cardExpMonth, c.cardExpYear);
  const stripeOn = stripeEnabled();
  const cardLink = `${await baseUrl()}/tarjeta/${c.cardToken}`;
  const askText = `Hola${c.contactName ? ` ${c.contactName}` : ""}, para tus próximos pedidos de ${user.organization.name} puedes guardar tu tarjeta aquí. Es la página segura de Stripe y no se cobra nada: ${cardLink}`;
  const wa = whatsappLink(c.phone, askText);
  const notice = sp.tarjeta ? NOTICE[sp.tarjeta] : sp.nuevo ? (["Cliente agregado.", "bg-emerald-400/10 text-emerald-200 ring-emerald-400/20"] as [string, string]) : null;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <Link href="/panel/clientes" className="text-sm text-muted hover:text-ink">← Clientes</Link>
        <div className="mt-2 flex flex-wrap items-center gap-4">
          <Avatar name={c.name} className="h-14 w-14 text-xl" />
          <div className="min-w-0">
            <h1 className="text-3xl font-extrabold tracking-tight">{c.name}</h1>
            <p className="text-sm text-muted">{SOURCES[c.source] ?? c.source} · cliente desde {date(c.createdAt)}</p>
          </div>
          <div className="ml-auto"><StageBadge stage={stage} isNew={isNew(c.createdAt)} /></div>
        </div>
      </div>

      {notice && <p className={`rounded-2xl p-3 text-sm ring-1 ${notice[1]}`}>{notice[0]}</p>}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Te ha comprado" value={mxn(spent)} icon="coin" />
        <Stat label="Pedidos" value={delivered.length} icon="box" />
        <Stat label="Último pedido" value={date(lastOrderAt)} icon="chart" />
        <Stat label="Prueba" value={trials[0] ? TRIAL_STATUS[trials[0].status] : "—"} icon="gift" />
      </div>

      <section className="card space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-xl font-extrabold tracking-tight">Forma de pago</h2>
          <span className="ml-auto text-xs text-muted">Protegido por Stripe · Mu9 no guarda el número</span>
        </div>
        {card ? (
          <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-canvas p-4">
            <div>
              <p className="font-bold"><CardBadge card={card} expired={expired} /></p>
              <p className="text-sm text-muted">Vence {String(c.cardExpMonth).padStart(2, "0")}/{c.cardExpYear} · guardada el {date(c.cardAddedAt)}</p>
            </div>
            <div className="ml-auto flex gap-2">
              <form action={startCardSetup.bind(null, c.id)}><button className="btn-secondary btn-sm">Cambiar</button></form>
              <form action={deleteCard.bind(null, c.id)}><button className="btn-secondary btn-sm">Quitar</button></form>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-muted">Sin tarjeta. Captúrala tú (si te la dio en persona o por teléfono) o mándale un link para que la guarde él mismo.</p>
            <div className="flex flex-wrap gap-2">
              <form action={startCardSetup.bind(null, c.id)}>
                <button className="btn-brand" disabled={!stripeOn}>Capturar tarjeta</button>
              </form>
              {stripeOn && wa && (
                <a href={wa} target="_blank" rel="noreferrer" className="btn-secondary"><Icon name="whatsapp" className="h-4 w-4" /> Pedírsela por WhatsApp</a>
              )}
              {stripeOn && <CopyLink url={cardLink} className="btn-secondary" label="Copiar link para el cliente" />}
            </div>
            {!stripeOn && <p className="rounded-2xl bg-amber-400/10 p-3 text-sm text-amber-200 ring-1 ring-amber-400/20">Falta conectar Stripe a Mu9 (llave STRIPE_SECRET_KEY) para guardar tarjetas.</p>}
          </div>
        )}
      </section>

      {trials.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-xl font-extrabold tracking-tight">Pruebas y pedidos</h2>
          <div className="card overflow-x-auto p-0!">
            <table className="w-full text-left text-sm">
              <thead className="text-muted"><tr><th className="p-3">Fecha</th><th>Qué</th><th>Piezas</th><th>Estatus</th><th className="pr-3 text-right">Total</th></tr></thead>
              <tbody>
                {trials.flatMap((t) => [
                  ...t.reorders.map((r) => (
                    <tr key={r.id} className="border-t border-line">
                      <td className="p-3">{date(r.deliveredAt ?? r.createdAt)}</td>
                      <td>Recompra</td>
                      <td>{r.units}</td>
                      <td>{r.status === "DELIVERED" ? "Entregada" : "Pedida"}</td>
                      <td className="pr-3 text-right">{r.totalMxn != null ? mxn(r.totalMxn) : "—"}</td>
                    </tr>
                  )),
                  <tr key={t.id} className="border-t border-line">
                    <td className="p-3">{date(t.createdAt)}</td>
                    <td>Prueba{t.soldUnits != null ? ` · vendió ${t.soldUnits}` : ""}</td>
                    <td>{t.sentUnits}</td>
                    <td>{TRIAL_STATUS[t.status]}</td>
                    <td className="pr-3 text-right text-muted">Gratis</td>
                  </tr>,
                ])}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {contact && contact.events.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-xl font-extrabold tracking-tight">Mensajes</h2>
          <div className="card space-y-3">
            {contact.events.map((e) => (
              <div key={e.id} className="flex gap-3 text-sm">
                <span className="w-24 shrink-0 text-muted">{date(e.createdAt)}</span>
                <span className="min-w-0 break-words">{e.subject ?? (e.message || e.status || e.kind)}{e.channel ? <span className="text-muted"> · {e.channel}</span> : null}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="space-y-2">
        <h2 className="text-xl font-extrabold tracking-tight">Datos del cliente</h2>
        <CustomerForm action={updateCustomer.bind(null, c.id)} states={STATE_NAMES}
          values={{ name: c.name, contactName: c.contactName, email: c.email, phone: c.phone, city: c.city, state: c.state, notes: c.notes, stage: c.stage }} />
        {c.source === "MANUAL" && (
          <form action={deleteCustomer.bind(null, c.id)} className="text-right">
            <button className="text-sm text-red-300 underline-offset-4 hover:underline">Borrar cliente</button>
          </form>
        )}
      </section>
    </div>
  );
}
