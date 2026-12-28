import Link from "next/link";
import { db } from "@/lib/db";
import { requireBrand } from "@/lib/auth";
import { SHOP_TYPES } from "@/lib/shop-types";
import { FILE_KINDS, PERSON_TYPES, TAX_REGIMES } from "@/lib/fiscal";

const regimeLabel = (type: string | null, code: string | null) => {
  const found = (TAX_REGIMES[type ?? ""] ?? []).find(([c]) => c === code);
  return found ? ` · ${found[1]}` : "";
};
import { splitList } from "@/lib/text";
import { STATUS_ACTION, TRIAL_STATUS, nextStatuses } from "@/lib/trials";
import { moveTrial, saveNote } from "./actions";
import { CARRIERS, trackingLabel } from "@/lib/tracking";
import { carrierName, labelsAvailable } from "@/lib/shipping-labels";
import { isAdmin } from "@/lib/admin";
import { TrackLink } from "@/components/Tracking";
import { type TrialFilters, trialWhere } from "./filters";

const BADGE: Record<string, string> = {
  REQUESTED: "bg-amber-100 text-amber-900",
  APPROVED: "bg-sky-100 text-sky-900",
  SHIPPED: "bg-indigo-100 text-indigo-900",
  RECEIVED: "bg-brand-700/25 text-brand-200",
  REJECTED: "bg-line text-muted",
};

export default async function TrialsPage({ searchParams }: { searchParams: Promise<TrialFilters> }) {
  const user = await requireBrand();
  const filters = await searchParams;
  const canLabel = labelsAvailable(isAdmin(user.email));
  const [trials, byStatus, byState] = await Promise.all([
    db.trialRequest.findMany({
      where: trialWhere(user.organizationId, filters),
      include: { shop: { include: { place: true, files: { select: { id: true, kind: true }, orderBy: { kind: "asc" } } } }, labels: { where: { activeTrialId: { not: null } } } },
      orderBy: { createdAt: "desc" },
    }),
    db.trialRequest.groupBy({ by: ["status"], where: { brandId: user.organizationId }, _count: true }),
    db.trialRequest.groupBy({ by: ["state"], where: { brandId: user.organizationId }, _count: true, orderBy: { state: "asc" } }),
  ]);
  const counts = Object.fromEntries(byStatus.map((s) => [s.status, s._count]));
  const total = byStatus.reduce((n, s) => n + s._count, 0);
  const qs = (extra: TrialFilters) => {
    const p = new URLSearchParams(Object.entries({ ...filters, ...extra }).filter(([, v]) => v) as [string, string][]);
    return p.toString() ? `?${p}` : "";
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <Link href="/panel" className="text-sm text-muted hover:text-ink">← Tu panel</Link>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight">Solicitudes de prueba</h1>
        </div>
        <Link href="/panel/envios" className="btn-secondary ml-auto">Ver envíos en el mapa</Link>
        <a href={`/panel/pruebas/csv${qs({})}`} className="btn-secondary">Descargar CSV</a>
      </div>

      <div className="flex flex-wrap gap-2">
        <Link href={qs({ estatus: "" })} className={`rounded-full px-3 py-1 text-sm ${!filters.estatus ? "bg-brand-700 text-white" : "bg-line"}`}>
          Todas ({total})
        </Link>
        {Object.entries(TRIAL_STATUS).map(([k, label]) => (
          <Link key={k} href={qs({ estatus: k })} className={`rounded-full px-3 py-1 text-sm ${filters.estatus === k ? "bg-brand-700 text-white" : "bg-line"}`}>
            {label} ({counts[k] ?? 0})
          </Link>
        ))}
      </div>

      {byState.length > 1 && (
        <form className="flex items-center gap-2">
          {filters.estatus && <input type="hidden" name="estatus" value={filters.estatus} />}
          <select name="estado" defaultValue={filters.estado ?? ""} className="input max-w-xs">
            <option value="">Todos los estados</option>
            {byState.map((s) => (
              <option key={s.state} value={s.state}>{s.state} ({s._count})</option>
            ))}
          </select>
          <button className="btn-secondary">Filtrar</button>
        </form>
      )}

      {trials.length === 0 ? (
        <p className="text-muted">
          {total === 0
            ? "Todavía no te piden pruebas. Comparte tu link por WhatsApp, correo o Instagram."
            : "No hay solicitudes con ese filtro."}
        </p>
      ) : (
        <div className="space-y-3">
          {trials.map((t) => (
            <div key={t.id} className="card space-y-3">
              <div className="flex flex-wrap items-start gap-3">
                <div>
                  <div className="text-lg font-semibold">{t.shop.name}</div>
                  <div className="text-sm text-muted">
                    {splitList(t.shop.place?.types).map((x) => SHOP_TYPES[x]).filter(Boolean).join(", ") || "Negocio"} ·{" "}
                    {t.city}, {t.state} · pidió el {t.createdAt.toLocaleDateString("es-MX")}
                  </div>
                </div>
                <span className={`ml-auto rounded px-2 py-0.5 text-sm ${BADGE[t.status]}`}>{TRIAL_STATUS[t.status]}</span>
              </div>
              <div className="grid gap-2 text-sm sm:grid-cols-2">
                <div>
                  <div className="font-medium">Enviar a</div>
                  <div>{t.contactName}</div>
                  <div>{t.address}, col. {t.neighborhood}</div>
                  <div>CP {t.postalCode}, {t.city}, {t.state}</div>
                </div>
                <div>
                  <div className="font-medium">Contacto</div>
                  <div>
                    <a className="underline" href={`https://wa.me/52${t.phone}`} target="_blank" rel="noreferrer">WhatsApp {t.phone}</a>
                  </div>
                  <div><a className="underline" href={`mailto:${t.email}`}>{t.email}</a></div>
                  {t.socials && <div>{t.socials}</div>}
                </div>
              </div>
              {t.comments && <p className="rounded bg-canvas p-2 text-sm">“{t.comments}”</p>}
              {(t.shop.rfc || t.shop.files.length > 0) && (
                <details className="rounded-2xl bg-canvas p-3 text-sm">
                  <summary className="cursor-pointer font-medium">Datos fiscales y fotos del negocio</summary>
                  {t.shop.rfc && (
                    <div className="mt-2 grid gap-1 sm:grid-cols-2">
                      <div>{PERSON_TYPES[t.shop.personType ?? ""] ?? ""} · RFC <strong>{t.shop.rfc}</strong></div>
                      <div>Razón social: {t.shop.legalName}</div>
                      <div>Régimen fiscal: {t.shop.taxRegime}{regimeLabel(t.shop.personType, t.shop.taxRegime)}</div>
                      <div>Uso de CFDI: {t.shop.cfdiUse} · C.P. fiscal {t.shop.taxPostalCode}</div>
                    </div>
                  )}
                  <div className="mt-3 flex flex-wrap gap-3">
                    {t.shop.files.map((f) =>
                      f.kind === "CSF" ? (
                        <a key={f.id} href={`/api/comercio/archivo/${f.id}`} target="_blank" rel="noreferrer" className="btn-secondary btn-sm self-center">Ver constancia fiscal (PDF)</a>
                      ) : (
                        <a key={f.id} href={`/api/comercio/archivo/${f.id}`} target="_blank" rel="noreferrer" className="block w-32 space-y-1">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={`/api/comercio/archivo/${f.id}`} alt={FILE_KINDS[f.kind]?.label} className="aspect-[4/3] w-full rounded-xl object-cover" loading="lazy" />
                          <span className="block text-xs text-muted">{FILE_KINDS[f.kind]?.label}</span>
                        </a>
                      ),
                    )}
                  </div>
                </details>
              )}
              <div className="flex flex-wrap items-center gap-2">
                <form action={saveNote} className="flex flex-1 gap-2">
                  <input type="hidden" name="id" value={t.id} />
                  <input name="note" defaultValue={t.brandNote ?? ""} placeholder="Nota interna" className="input" />
                  <button className="btn-secondary">Guardar nota</button>
                </form>
                {nextStatuses(t.status).filter((to) => to !== "SHIPPED" && !(to === "REJECTED" && t.labels[0] && t.labels[0].status !== "AWAITING")).map((to) => (
                  <form key={to} action={moveTrial}>
                    <input type="hidden" name="id" value={t.id} />
                    <input type="hidden" name="to" value={to} />
                    <button className={to === "REJECTED" ? "btn-secondary" : "btn"}>{STATUS_ACTION[to]}</button>
                  </form>
                ))}
              </div>
              {t.status === "APPROVED" && (t.labels.length > 0 || canLabel) && (
                <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-canvas p-3 text-sm">
                  <span className="flex-1">
                    {t.labels[0]?.trackingNumber
                      ? `Guía lista: ${carrierName(t.labels[0].carrier)} ${t.labels[0].trackingNumber}. Imprímela y déjalo en la sucursal.`
                      : t.labels[0]?.status === "AWAITING" ? "Falta que el negocio pague su envío. En cuanto pague, aquí aparece la guía."
                        : t.labels.length ? "Esta guía está en proceso."
                          : "Prepara el paquete y el negocio paga su envío por DHL, Estafeta u otra paquetería. A ti te llega la guía lista."}
                  </span>
                  <Link href={`/panel/envios/guia/${t.id}`} className="btn btn-sm">{t.labels[0]?.status === "AWAITING" ? "Ver envío" : t.labels.length ? "Ver guía" : "Enviar por paquetería"}</Link>
                </div>
              )}
              {t.status === "APPROVED" && (t.labels.length === 0 || t.labels[0].status === "AWAITING") && (
                <form action={moveTrial} className="flex flex-wrap items-center gap-2 rounded-2xl bg-canvas p-3">
                  <input type="hidden" name="id" value={t.id} />
                  <input type="hidden" name="to" value="SHIPPED" />
                  <select name="carrier" defaultValue="" className="input w-44!">
                    <option value="">Paquetería</option>
                    {Object.entries(CARRIERS).map(([k, c]) => <option key={k} value={k}>{c.name}</option>)}
                  </select>
                  <input name="trackingNumber" placeholder="¿Ya tienes guía? Ponla aquí (opcional)" className="input flex-1" />
                  <button className={canLabel ? "btn-secondary" : "btn"}>Marcar enviada</button>
                </form>
              )}
              {["APPROVED", "SHIPPED", "RECEIVED"].includes(t.status) && (
                <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
                  <span>Rastreo {trackingLabel(t.trackingCode)}{t.carrier && ` · ${CARRIERS[t.carrier]?.name}`}{t.trackingNumber && ` ${t.trackingNumber}`}</span>
                  <TrackLink code={t.trackingCode} className="ml-auto text-sm font-semibold text-ink underline-offset-4 hover:underline" />
                </div>
              )}
              {(t.shippedAt || t.receivedAt) && (
                <p className="text-xs text-muted">
                  {t.shippedAt && `Enviada el ${t.shippedAt.toLocaleDateString("es-MX")}. `}
                  {t.receivedAt && `Recibida el ${t.receivedAt.toLocaleDateString("es-MX")}.`}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
