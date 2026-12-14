import Link from "next/link";
import { requireBrand } from "@/lib/auth";
import { mxn } from "@/lib/commission";
import { Avatar, Icon, Stat } from "@/components/ui";
import { TABS, inTab, isTab, loadCustomers, matches, summarize, syncCustomers, type Tab } from "@/lib/customers";
import { CardBadge, StageBadge } from "./ui";

const date = (d: Date | null) => (d ? d.toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "2-digit" }) : "—");

/** Base de clientes de la marca, como la de Stripe: activos, nuevos, interesados y con tarjeta. */
export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ ver?: string; q?: string }> }) {
  const user = await requireBrand();
  const sp = await searchParams;
  const tab: Tab = isTab(sp.ver) ? sp.ver : "todos";
  const q = (sp.q ?? "").slice(0, 80);
  await syncCustomers(user.organizationId);
  const all = await loadCustomers(user.organizationId);
  const sum = summarize(all);
  const rows = all.filter((r) => inTab(r, tab) && matches(r, q));
  const qs = (extra: Record<string, string>) => {
    const p = new URLSearchParams(Object.entries({ ver: tab === "todos" ? "" : tab, q, ...extra }).filter(([, v]) => v));
    return p.toString() ? `?${p}` : "?";
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <Link href="/panel" className="text-sm text-muted hover:text-ink">← Tu panel</Link>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight">Clientes</h1>
          <p className="text-muted">Todos los negocios que te compran, que pidieron tu prueba o que les interesa tu producto (también en Descubre).</p>
        </div>
        <div className="ml-auto flex gap-2">
          <a href={`/panel/clientes/csv${qs({})}`} className="btn-secondary">Descargar CSV</a>
          <Link href="/panel/clientes/nuevo" className="btn-brand"><Icon name="plus" className="h-4 w-4" /> Agregar cliente</Link>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Clientes activos" value={sum.activos} icon="check" />
        <Stat label="Nuevos (30 días)" value={sum.nuevos} icon="sparkle" />
        <Stat label="Interesados" value={sum.interesados} icon="user" />
        <Stat label="Te han comprado" value={mxn(sum.spentMxn)} icon="coin" />
      </div>

      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
        {(Object.keys(TABS) as Tab[]).map((k) => (
          <Link key={k} href={qs({ ver: k === "todos" ? "" : k })}
            className={`shrink-0 rounded-full px-3 py-1.5 text-sm font-semibold ${tab === k ? "bg-brand-700 text-white" : "bg-line"}`}>
            {TABS[k]} <span className="opacity-70">{sum[k]}</span>
          </Link>
        ))}
      </div>

      <form className="flex gap-2">
        {tab !== "todos" && <input type="hidden" name="ver" value={tab} />}
        <input name="q" defaultValue={q} placeholder="Buscar por nombre, correo, teléfono o ciudad" className="input" />
        <button className="btn-secondary">Buscar</button>
      </form>

      {rows.length === 0 ? (
        <div className="card space-y-2 text-center text-muted">
          <p>{all.length === 0 ? "Todavía no tienes clientes." : "No hay clientes con ese filtro."}</p>
          {all.length === 0 && (
            <p className="text-sm">
              Aparecen solos cuando un negocio se registra con tu link, te pide la prueba o te dice que le interesa.
              También puedes <Link href="/panel/clientes/nuevo" className="underline">agregarlos tú</Link>.
            </p>
          )}
        </div>
      ) : (
        <>
          {/* Celular: tarjetas */}
          <div className="space-y-2 md:hidden">
            {rows.map((r) => (
              <Link key={r.id} href={`/panel/clientes/${r.id}`} className="card card-hover flex items-center gap-3">
                <Avatar name={r.name} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">{r.name}</p>
                  <p className="truncate text-sm text-muted">{[r.city, r.state].filter(Boolean).join(", ") || r.email || r.phone || "—"}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs"><StageBadge stage={r.stage} isNew={r.isNew} />{r.card && <CardBadge card={r.card} expired={r.cardExpired} />}</div>
                </div>
                <div className="text-right">
                  <p className="font-bold">{mxn(r.spentMxn)}</p>
                  <p className="text-xs text-muted">{r.orders} {r.orders === 1 ? "pedido" : "pedidos"}</p>
                </div>
              </Link>
            ))}
          </div>
          {/* Computadora: tabla como la de Stripe */}
          <div className="card hidden overflow-x-auto p-0! md:block">
            <table className="w-full text-left text-sm">
              <thead className="text-muted">
                <tr>
                  <th className="p-3">Cliente</th><th>Etapa</th><th>Tarjeta</th><th className="text-right">Total</th>
                  <th className="text-right">Pedidos</th><th className="pl-4">Último pedido</th><th className="pr-3">Cliente desde</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-t border-line hover:bg-canvas/60">
                    <td className="p-3">
                      <Link href={`/panel/clientes/${r.id}`} className="flex items-center gap-3">
                        <Avatar name={r.name} className="h-9 w-9 text-sm" />
                        <span className="min-w-0">
                          <span className="block font-semibold hover:underline">{r.name}</span>
                          <span className="block truncate text-xs text-muted">{r.email ?? r.phone ?? [r.city, r.state].filter(Boolean).join(", ")}</span>
                        </span>
                      </Link>
                    </td>
                    <td><StageBadge stage={r.stage} isNew={r.isNew} /></td>
                    <td><CardBadge card={r.card} expired={r.cardExpired} /></td>
                    <td className="text-right font-semibold">{mxn(r.spentMxn)}</td>
                    <td className="text-right">{r.orders}</td>
                    <td className="pl-4">{date(r.lastOrderAt)}</td>
                    <td className="pr-3">{date(r.since)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
