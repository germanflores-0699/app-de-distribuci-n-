import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/session";
import { isAdmin } from "@/lib/admin";
import { mxn } from "@/lib/commission";
import { enviaLive } from "@/lib/envia";
import type { ParcelData, PlaceData } from "@/lib/shipping";
import { carrierName, currentQuotes, labelsAvailable } from "@/lib/shipping-labels";
import { payShipping } from "../actions";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
export const metadata = { title: "Paga tu envío · Mu9", robots: { index: false } };

const NOTICE: Record<string, string> = {
  precio: "Los precios se actualizaron. Revisa y elige otra vez.",
  pago: "No se pudo abrir la página de pago. Intenta de nuevo.",
};

/** El comercio compara paqueterías y paga el envío de su prueba. Se abre con el link: no muestra la dirección completa. */
export default async function PayShippingPage({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Promise<{ aviso?: string; pago?: string }> }) {
  const [{ code }, { aviso, pago }] = await Promise.all([params, searchParams]);
  const trial = await db.trialRequest.findUnique({
    where: { trackingCode: code },
    include: { brand: { select: { name: true } }, shop: { select: { name: true } }, labels: { orderBy: { createdAt: "desc" }, take: 5 } },
  });
  if (!trial || trial.status === "REJECTED") notFound();
  const user = await currentUser();
  const label = trial.labels.find((l) => l.activeTrialId);
  const failed = trial.labels.find((l) => l.status === "FAILED" && l.paidMxn);
  const open = label?.status === "AWAITING" && trial.status === "APPROVED" && label.live === enviaLive() && labelsAvailable(isAdmin(user?.email));
  const { quotes, error } = open ? await currentQuotes(label) : { quotes: [], error: null };
  const parcel = label?.parcel as ParcelData | undefined;
  const to = label?.destination as PlaceData | undefined;

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight">{label?.trackingNumber ? "Tu envío está pagado" : "Paga tu envío"}</h1>
        <p className="text-muted">Prueba de <strong className="text-ink">{trial.brand.name}</strong> para <strong className="text-ink">{trial.shop.name}</strong></p>
      </div>
      {aviso && NOTICE[aviso] && <p role="alert" className="rounded-2xl bg-amber-400/10 p-3 text-sm text-amber-200 ring-1 ring-amber-400/20">{NOTICE[aviso]}</p>}
      {open && !label.live && <p className="rounded-2xl bg-sky-400/10 p-3 text-sm text-sky-200 ring-1 ring-sky-400/20">Modo de prueba: los precios son simulados y no se cobra nada.</p>}
      {open && failed && (
        <p className="rounded-2xl bg-amber-400/10 p-3 text-sm text-amber-200 ring-1 ring-amber-400/20">
          No se pudo hacer tu guía de {carrierName(failed.carrier)}. {failed.refundedAt ? `Te regresamos ${mxn(failed.paidMxn!)} a tu tarjeta; el banco tarda unos días en mostrarlo.` : "Tu devolución está en proceso."} Elige otra opción.
        </p>
      )}

      {open ? (
        <>
          <div className="card text-sm">
            <div>Llega a {to?.city}, {to?.state}, CP {to?.postalCode}</div>
            <div className="text-muted">{parcel?.content} · {parcel?.weight} kg · {parcel?.length} × {parcel?.width} × {parcel?.height} cm</div>
          </div>
          <p className="text-sm text-muted">El producto lo pone la marca; aquí pagas solo el envío. Elige la paquetería que prefieras.</p>
          {error && <p role="alert" className="card text-amber-200">{error}</p>}
          <ul className="space-y-2">
            {quotes.map((q, i) => (
              <li key={`${q.carrier}-${q.service}`}>
                <form action={payShipping} className="card flex flex-wrap items-center gap-3 p-4!">
                  <input type="hidden" name="code" value={code} />
                  <input type="hidden" name="carrier" value={q.carrier} />
                  <input type="hidden" name="service" value={q.service} />
                  <input type="hidden" name="price" value={q.priceMxn} />
                  <div className="min-w-48 flex-1">
                    <div className="font-bold">{q.carrierName} <span className="font-medium text-muted">{q.serviceName}</span></div>
                    <div className="text-sm text-muted">{q.estimate ? `Entrega estimada: ${q.estimate}` : "Sin fecha estimada"}{i === 0 && <span className="ml-2 font-semibold text-emerald-300">El más barato</span>}</div>
                  </div>
                  <div className="text-xl font-extrabold">{mxn(q.priceMxn)}</div>
                  <button className="btn btn-sm">Pagar</button>
                </form>
              </li>
            ))}
          </ul>
          <p className="text-xs text-muted">Pagas con tarjeta en la página segura de Stripe. Mu9 no ve ni guarda tu número de tarjeta. Si la guía no se puede hacer, se te regresa tu dinero.</p>
        </>
      ) : label?.trackingNumber ? (
        <div className="card space-y-3">
          <p>{pago && <strong>¡Gracias! </strong>}Va por {carrierName(label.carrier)}, guía {label.trackingNumber}. {trial.brand.name} ya la tiene para despachar tu paquete.</p>
          <Link href={`/rastreo/${code}`} className="btn">Rastrear mi envío</Link>
        </div>
      ) : label && ["BUYING", "UNKNOWN", "CANCELING"].includes(label.status) ? (
        <p className="card">{label.paidAt ? "Recibimos tu pago y estamos confirmando tu guía con la paquetería. No vuelvas a pagar: aquí mismo verás el resultado." : "Estamos confirmando la guía con la paquetería."}</p>
      ) : (
        <div className="card space-y-3">
          <p>{trial.status === "APPROVED" || trial.status === "REQUESTED" ? `Todavía no hay envío por pagar. ${trial.brand.name} te avisa cuando tenga listo el paquete.` : "Este envío ya salió."}</p>
          <Link href={`/rastreo/${code}`} className="btn-secondary btn-sm">Ver rastreo</Link>
        </div>
      )}
    </div>
  );
}
