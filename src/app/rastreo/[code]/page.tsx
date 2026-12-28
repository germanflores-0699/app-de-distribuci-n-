import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/session";
import { Avatar, Icon } from "@/components/ui";
import ShipmentsMap from "@/components/ShipmentsMapLoader";
import { TrackingSteps } from "@/components/Tracking";
import { CARRIERS, STAGE_LABEL, STAGE_TEXT, carrierLink, isStage, pointOf, toMapShipment, trackingLabel } from "@/lib/tracking";
import { locate } from "@/lib/geo";
import { refreshLabels } from "@/lib/shipping-labels";
import { confirmReceived } from "@/app/panel/pruebas/actions";

export const dynamic = "force-dynamic";

/**
 * Rastreo público de un envío, como el de DHL: cualquiera con el link lo ve (sin dirección exacta).
 * La marca y el negocio lo abren desde su panel; también se puede mandar por WhatsApp.
 */
export default async function TrackingPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const found = await db.trialRequest.findUnique({ where: { trackingCode: code }, select: { id: true } });
  if (!found) notFound();
  await refreshLabels({ trialId: found.id }); // si la guía se compró en Mu9, pregunta a la paquetería
  const trial = await db.trialRequest.findUnique({
    where: { trackingCode: code },
    include: { brand: true, shop: true, events: { orderBy: { createdAt: "desc" } }, labels: { where: { activeTrialId: { not: null }, status: "AWAITING" }, select: { id: true } } },
  });
  if (!trial || trial.status === "REJECTED") notFound();
  const user = await currentUser();
  const isShop = user?.organizationId === trial.shopId;

  const origin = pointOf(trial.brand) ?? locate("", "Ciudad de México");
  const ship = toMapShipment(trial, origin);
  const stage = ship?.stage ?? null;
  const link = carrierLink(trial.carrier, trial.trackingNumber);
  const last = trial.events[0];

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="space-y-1">
        <p className="text-sm font-semibold text-muted">Rastreo · {trackingLabel(trial.trackingCode)}</p>
        <h1 className="text-3xl font-extrabold tracking-tight">
          {stage ? STAGE_LABEL[stage] : "Por aprobar"}
          {stage && stage !== "DELIVERED" && <span className="text-muted"> rumbo a {trial.city}</span>}
        </h1>
        <p className="text-muted">
          Prueba de <strong className="text-ink">{trial.brand.name}</strong> para <strong className="text-ink">{trial.shop.name}</strong>
          {last && <> · actualizado el {last.createdAt.toLocaleString("es-MX", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</>}
        </p>
      </div>

      {isShop && trial.status === "APPROVED" && trial.labels.length > 0 && (
        <div className="card flex flex-wrap items-center gap-3">
          <span className="flex-1">Tu prueba está lista. Elige la paquetería y paga tu envío para que salga.</span>
          <Link href={`/envio/${trial.trackingCode}`} className="btn btn-sm">Pagar mi envío</Link>
        </div>
      )}

      <div className="overflow-hidden rounded-3xl ring-1 ring-line">
        {ship ? (
          <ShipmentsMap origin={origin} originLabel={trial.brand.name} shipments={[ship]} />
        ) : (
          <div className="flex h-48 items-center justify-center bg-surface text-muted">La marca todavía no aprueba la prueba.</div>
        )}
      </div>

      <div className="card space-y-5">
        <TrackingSteps stage={stage} />
        <div className="grid gap-3 text-sm sm:grid-cols-3">
          <div className="flex items-center gap-3">
            <Avatar name={trial.brand.name} className="h-10 w-10 text-sm" />
            <div><div className="text-muted">Sale de</div><div className="font-semibold">{[trial.brand.city, trial.brand.state].filter(Boolean).join(", ") || trial.brand.name}</div></div>
          </div>
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-400/15 text-amber-300"><Icon name="store" /></span>
            <div><div className="text-muted">Llega a</div><div className="font-semibold">{trial.city}{trial.state !== trial.city ? `, ${trial.state}` : ""}</div></div>
          </div>
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-brand-700/25 text-brand-200"><Icon name="truck" /></span>
            <div>
              <div className="text-muted">{trial.carrier ? CARRIERS[trial.carrier]?.name : "Paquetería"}</div>
              <div className="font-semibold">{trial.trackingNumber ? `Guía ${trial.trackingNumber}` : "Sin guía todavía"}</div>
            </div>
          </div>
        </div>
        {link && (
          <a href={link} target="_blank" rel="noreferrer" className="btn-secondary btn-sm">
            Ver también en {CARRIERS[trial.carrier!].name} <Icon name="arrow" className="h-4 w-4" />
          </a>
        )}
        {isShop && trial.status === "SHIPPED" && (
          <form action={confirmReceived} className="flex flex-wrap items-center gap-3 rounded-2xl bg-canvas p-3">
            <input type="hidden" name="id" value={trial.id} />
            <span className="text-sm">¿Ya te llegó?</span>
            <button className="btn btn-sm ml-auto">Sí, ya lo recibí</button>
          </form>
        )}
      </div>

      <section className="card space-y-1">
        <h2 className="mb-2 font-bold">Historial del envío</h2>
        {trial.events.length === 0 && <p className="text-sm text-muted">Sin movimientos todavía.</p>}
        <ol className="relative space-y-4 border-l border-line pl-5">
          {trial.events.map((e, i) => (
            <li key={e.id} className="relative">
              <span className={`absolute top-1 -left-[26px] h-3 w-3 rounded-full ring-4 ring-surface ${i === 0 ? "bg-brand-400" : "bg-line"}`} />
              <div className="font-semibold">{isStage(e.stage) ? STAGE_LABEL[e.stage] : e.stage}{e.city ? ` · ${e.city}` : ""}</div>
              <div className="text-sm text-muted">{e.note || (isStage(e.stage) ? STAGE_TEXT[e.stage] : "")}</div>
              <div className="text-xs text-muted">{e.createdAt.toLocaleString("es-MX", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</div>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
