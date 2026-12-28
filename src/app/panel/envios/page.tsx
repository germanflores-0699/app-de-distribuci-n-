import Link from "next/link";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { requireBrand } from "@/lib/auth";
import { CITIES, STATE_NAMES, locate } from "@/lib/geo";
import { CARRIERS, MANUAL_STAGES, STAGES, STAGE_LABEL, pointOf, toMapShipment, trackingLabel } from "@/lib/tracking";
import { whatsappLink } from "@/lib/trials";
import ShipmentsMap from "@/components/ShipmentsMapLoader";
import { refreshLabels } from "@/lib/shipping-labels";
import { TrackingSteps } from "@/components/Tracking";
import { addShipmentUpdate, saveTracking } from "../pruebas/actions";

export default async function ShipmentsPage({ searchParams }: { searchParams: Promise<{ ver?: string }> }) {
  const user = await requireBrand();
  const brand = user.organization;
  const { ver } = await searchParams;
  await refreshLabels({ brandId: brand.id }); // las guías compradas en Mu9 se actualizan solas
  const trials = await db.trialRequest.findMany({
    where: { brandId: brand.id, status: { in: ["APPROVED", "SHIPPED", "RECEIVED"] } },
    include: { shop: true, events: { orderBy: { createdAt: "asc" } }, labels: { where: { activeTrialId: { not: null } } } },
    orderBy: { updatedAt: "desc" },
  });
  const origin = pointOf(brand) ?? locate("", "Ciudad de México");
  const all = trials.flatMap((t) => {
    const s = toMapShipment(t, origin);
    return s ? [{ ...s, trial: t }] : [];
  });
  const active = all.filter((s) => !s.delivered);
  const shown = ver === "todos" ? all : active.length ? active : all;
  const count = (stage: string) => all.filter((s) => s.stage === stage).length;
  const cityNames = Object.keys(CITIES);
  const h = await headers();
  const base = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;

  return (
    <div className="space-y-6">
      <div>
        <Link href="/panel" className="text-sm text-muted hover:text-ink">← Tu panel</Link>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight">Tus envíos en el mapa</h1>
        <p className="text-muted">Dónde va cada prueba y dónde está cada negocio. Cada envío tiene su link de rastreo para mandárselo al negocio.</p>
      </div>

      <div className="grid grid-cols-5 gap-2">
        {STAGES.map((s) => (
          <div key={s} className="rounded-2xl bg-surface p-3 text-center ring-1 ring-white/5">
            <div className="text-2xl font-extrabold">{count(s)}</div>
            <div className="text-[11px] leading-tight font-medium text-muted">{STAGE_LABEL[s]}</div>
          </div>
        ))}
      </div>

      {all.length === 0 ? (
        <p className="card text-muted">
          Cuando apruebes una prueba en <Link href="/panel/pruebas" className="underline">Solicitudes de prueba</Link> aparece aquí, con su ruta en el mapa.
        </p>
      ) : (
        <>
          <div className="space-y-2">
            <div className="flex gap-2 text-sm">
              <Link href="?" className={`rounded-full px-3 py-1 ${ver !== "todos" ? "bg-brand-700 text-white" : "bg-line"}`}>En camino ({active.length})</Link>
              <Link href="?ver=todos" className={`rounded-full px-3 py-1 ${ver === "todos" ? "bg-brand-700 text-white" : "bg-line"}`}>Todos los negocios ({all.length})</Link>
            </div>
            <div className="overflow-hidden rounded-3xl ring-1 ring-line">
              <ShipmentsMap origin={origin} shipments={shown} tall />
            </div>
            <p className="text-xs text-muted">Línea azul: lo que ya recorrió. Punteada: lo que le falta. Camioneta: donde va. Punto verde: ya entregado.</p>
          </div>

          <section className="space-y-3">
            <h2 className="text-xl font-extrabold tracking-tight">{ver === "todos" ? "Todos los envíos" : "En camino"}</h2>
            {shown.map(({ trial: t, ...s }) => {
              const trackUrl = `/rastreo/${t.trackingCode}`;
              const wa = whatsappLink(t.phone, `Hola ${t.contactName}, tu prueba de ${brand.name} va en camino. Aquí la puedes rastrear:`);
              return (
                <div key={s.id} className="card space-y-4">
                  <div className="flex flex-wrap items-start gap-3">
                    <div>
                      <div className="text-lg font-semibold">{t.shop.name}</div>
                      <div className="text-sm text-muted">
                        {t.city}{t.state !== t.city ? `, ${t.state}` : ""} · {trackingLabel(t.trackingCode)}
                        {t.carrier && ` · ${CARRIERS[t.carrier]?.name}`}{t.trackingNumber && ` ${t.trackingNumber}`}
                      </div>
                    </div>
                    <div className="ml-auto flex gap-2">
                      {wa && <a className="btn-secondary btn-sm" target="_blank" rel="noreferrer" href={`${wa}%20${encodeURIComponent(base + trackUrl)}`}>Mandar rastreo</a>}
                      <Link href={trackUrl} className="btn btn-sm">Ver rastreo</Link>
                    </div>
                  </div>
                  <TrackingSteps stage={s.stage} />
                  {t.labels[0]?.trackingNumber && !s.delivered && (
                    <div className="flex flex-wrap items-center gap-3 text-sm">
                      <span className={`flex-1 ${t.labels[0].issue ? "text-amber-200" : "text-muted"}`}>{t.labels[0].issue ?? "Guía comprada en Mu9: el rastreo se actualiza solo."}</span>
                      <Link href={`/panel/envios/guia/${t.id}`} className="btn-secondary btn-sm">Ver guía</Link>
                    </div>
                  )}
                  {t.status === "SHIPPED" && (
                    <details className="rounded-2xl bg-canvas p-3">
                      <summary className="cursor-pointer text-sm font-semibold">Actualizar dónde va</summary>
                      <form action={addShipmentUpdate} className="mt-3 grid gap-2 sm:grid-cols-[auto_1fr_1fr_auto]">
                        <input type="hidden" name="id" value={t.id} />
                        <select name="stage" className="input" defaultValue="IN_TRANSIT">
                          {MANUAL_STAGES.map((m) => <option key={m} value={m}>{STAGE_LABEL[m]}</option>)}
                        </select>
                        <input name="city" list="mu9-cities" placeholder="Ciudad donde va (ej. Monterrey)" className="input" />
                        <select name="state" className="input" defaultValue="">
                          <option value="">Estado</option>
                          {STATE_NAMES.map((n) => <option key={n}>{n}</option>)}
                        </select>
                        <button className="btn">Guardar</button>
                        <input name="note" placeholder="Nota opcional (ej. llegó al centro de DHL)" className="input sm:col-span-4" />
                      </form>
                      {t.labels.length === 0 && <form action={saveTracking} className="mt-3 flex flex-wrap gap-2 border-t border-line pt-3">
                        <input type="hidden" name="id" value={t.id} />
                        <select name="carrier" defaultValue={t.carrier ?? ""} className="input w-44!">
                          <option value="">Paquetería</option>
                          {Object.entries(CARRIERS).map(([k, c]) => <option key={k} value={k}>{c.name}</option>)}
                        </select>
                        <input name="trackingNumber" defaultValue={t.trackingNumber ?? ""} placeholder="Número de guía" className="input flex-1" />
                        <button className="btn-secondary">Guardar guía</button>
                      </form>}
                    </details>
                  )}
                </div>
              );
            })}
          </section>
          <datalist id="mu9-cities">{cityNames.map((c) => <option key={c} value={c} />)}</datalist>
        </>
      )}
    </div>
  );
}
