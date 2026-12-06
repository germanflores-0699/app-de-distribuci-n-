import Link from "next/link";
import { db } from "@/lib/db";
import { requireBrand } from "@/lib/auth";
import { SHOP_TYPES } from "@/lib/shop-types";
import { splitList } from "@/lib/text";
import { STATUS_ACTION, TRIAL_STATUS, nextStatuses } from "@/lib/trials";
import { moveTrial, saveNote } from "./actions";
import { type TrialFilters, trialWhere } from "./filters";

const BADGE: Record<string, string> = {
  REQUESTED: "bg-amber-100 text-amber-900",
  APPROVED: "bg-sky-100 text-sky-900",
  SHIPPED: "bg-indigo-100 text-indigo-900",
  RECEIVED: "bg-emerald-100 text-emerald-900",
  REJECTED: "bg-stone-200 text-stone-700",
};

export default async function TrialsPage({ searchParams }: { searchParams: Promise<TrialFilters> }) {
  const user = await requireBrand();
  const filters = await searchParams;
  const [trials, byStatus, byState] = await Promise.all([
    db.trialRequest.findMany({
      where: trialWhere(user.organizationId, filters),
      include: { shop: { include: { place: true } } },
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
          <Link href="/panel" className="text-sm text-stone-500 hover:text-black">← Tu panel</Link>
          <h1 className="mt-1 text-3xl font-bold">Solicitudes de prueba</h1>
        </div>
        <a href={`/panel/pruebas/csv${qs({})}`} className="btn-secondary ml-auto">Descargar CSV</a>
      </div>

      <div className="flex flex-wrap gap-2">
        <Link href={qs({ estatus: "" })} className={`rounded-full px-3 py-1 text-sm ${!filters.estatus ? "bg-emerald-700 text-white" : "bg-stone-200"}`}>
          Todas ({total})
        </Link>
        {Object.entries(TRIAL_STATUS).map(([k, label]) => (
          <Link key={k} href={qs({ estatus: k })} className={`rounded-full px-3 py-1 text-sm ${filters.estatus === k ? "bg-emerald-700 text-white" : "bg-stone-200"}`}>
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
        <p className="text-stone-600">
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
                  <div className="text-sm text-stone-500">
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
              {t.comments && <p className="rounded bg-stone-100 p-2 text-sm">“{t.comments}”</p>}
              <div className="flex flex-wrap items-center gap-2">
                <form action={saveNote} className="flex flex-1 gap-2">
                  <input type="hidden" name="id" value={t.id} />
                  <input name="note" defaultValue={t.brandNote ?? ""} placeholder="Nota interna o guía de paquetería" className="input" />
                  <button className="btn-secondary">Guardar nota</button>
                </form>
                {nextStatuses(t.status).map((to) => (
                  <form key={to} action={moveTrial}>
                    <input type="hidden" name="id" value={t.id} />
                    <input type="hidden" name="to" value={to} />
                    <button className={to === "REJECTED" ? "btn-secondary" : "btn"}>{STATUS_ACTION[to]}</button>
                  </form>
                ))}
              </div>
              {(t.shippedAt || t.receivedAt) && (
                <p className="text-xs text-stone-500">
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
