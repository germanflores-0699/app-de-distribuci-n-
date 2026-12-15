import { requireAdmin } from "@/lib/admin";
import Link from "next/link";
import { db } from "@/lib/db";
import { Stat } from "@/components/ui";
import { DEVICE_LABEL, pageLabel } from "@/lib/visits";
import { Header } from "../ui";

const RANGES: Record<string, string> = { "1": "Hoy", "7": "7 días", "30": "30 días", "90": "90 días" };
const TZ = "America/Mexico_City";

type Row = { label: string; n: number };

/** Lista con barra proporcional: páginas, de dónde llegan, ciudades. */
function Ranking({ title, rows, empty }: { title: string; rows: Row[]; empty: string }) {
  const max = Math.max(1, ...rows.map((r) => r.n));
  return (
    <section className="card space-y-3">
      <h2 className="text-lg font-bold">{title}</h2>
      {rows.length === 0 && <p className="text-sm text-muted">{empty}</p>}
      {rows.map((r) => (
        <div key={r.label} className="space-y-1 text-sm">
          <div className="flex gap-2"><span className="min-w-0 flex-1 truncate">{r.label}</span><span className="font-semibold tabular-nums">{r.n.toLocaleString("es-MX")}</span></div>
          <div className="h-1.5 rounded-full bg-canvas"><div className="h-1.5 rounded-full bg-brand-500" style={{ width: `${(r.n / max) * 100}%` }} /></div>
        </div>
      ))}
    </section>
  );
}

/** Quién entra a Mu9: visitantes, páginas, de dónde llegan, ciudades y dispositivos. */
export default async function Visits({ searchParams }: { searchParams: Promise<{ dias?: string }> }) {
  await requireAdmin();
  const { dias } = await searchParams;
  const days = RANGES[dias ?? ""] ? Number(dias) : 30;
  // "Hoy" es desde la medianoche de CDMX; los demás, los últimos N días contando hoy.
  const todayStart = new Date(new Date().toLocaleDateString("sv-SE", { timeZone: TZ }) + "T00:00:00-06:00");
  const since = new Date(todayStart.getTime() - (days - 1) * 86400_000);
  const where = { createdAt: { gte: since } };

  const [[totals], [online], daily, pages, refs, places, devices, kinds] = await Promise.all([
    db.$queryRaw<{ views: bigint; visitors: bigint }[]>`SELECT COUNT(*) AS views, COUNT(DISTINCT "visitorId") AS visitors FROM "PageView" WHERE "createdAt" >= ${since}`,
    db.$queryRaw<{ n: bigint }[]>`SELECT COUNT(DISTINCT "visitorId") AS n FROM "PageView" WHERE "createdAt" >= ${new Date(Date.now() - 5 * 60_000)}`,
    db.$queryRaw<{ day: string; views: bigint; visitors: bigint }[]>`
      SELECT to_char(("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE ${TZ}, 'YYYY-MM-DD') AS day, COUNT(*) AS views, COUNT(DISTINCT "visitorId") AS visitors
      FROM "PageView" WHERE "createdAt" >= ${since} GROUP BY 1 ORDER BY 1`,
    db.pageView.groupBy({ by: ["path"], where, _count: true, orderBy: { _count: { path: "desc" } }, take: 300 }),
    db.pageView.groupBy({ by: ["referrer"], where: { ...where, referrer: { not: null } }, _count: true, orderBy: { _count: { referrer: "desc" } }, take: 10 }),
    db.pageView.groupBy({ by: ["city", "region", "country"], where, _count: true, orderBy: { _count: { city: "desc" } }, take: 10 }),
    db.$queryRaw<{ device: string; visitors: bigint }[]>`SELECT device, COUNT(DISTINCT "visitorId") AS visitors FROM "PageView" WHERE "createdAt" >= ${since} GROUP BY 1 ORDER BY 2 DESC`,
    db.$queryRaw<{ kind: string | null; visitors: bigint }[]>`SELECT "orgKind" AS kind, COUNT(DISTINCT "visitorId") AS visitors FROM "PageView" WHERE "createdAt" >= ${since} GROUP BY 1`,
  ]);

  // Agrupa las páginas por su nombre (cada link de registro tiene su propia dirección).
  const byLabel = new Map<string, number>();
  for (const p of pages) byLabel.set(pageLabel(p.path), (byLabel.get(pageLabel(p.path)) ?? 0) + p._count);
  const topPages = [...byLabel].map(([label, n]) => ({ label, n })).sort((a, b) => b.n - a.n).slice(0, 10);

  // Una barra por día del periodo, aunque no haya visitas ese día.
  const counts = new Map(daily.map((d) => [d.day, Number(d.visitors)]));
  const viewsByDay = new Map(daily.map((d) => [d.day, Number(d.views)]));
  const series = Array.from({ length: days }, (_, i) => {
    const day = new Date(since.getTime() + i * 86400_000 + 12 * 3600_000).toLocaleDateString("sv-SE", { timeZone: TZ });
    return { day, visitors: counts.get(day) ?? 0, views: viewsByDay.get(day) ?? 0 };
  });
  const peak = Math.max(1, ...series.map((s) => s.visitors));
  const visitors = Number(totals?.visitors ?? 0);
  const views = Number(totals?.views ?? 0);
  const kind = Object.fromEntries(kinds.map((k) => [k.kind ?? "NONE", Number(k.visitors)]));
  const label = (d: string) => new Date(`${d}T12:00:00-06:00`).toLocaleDateString("es-MX", { timeZone: TZ, day: "numeric", month: "short" });

  return (
    <div className="space-y-6">
      <Header title="Visitas" subtitle="Quién entra a Mu9 y qué revisa. Anónimo: no se guarda la IP ni datos personales; los robots y este panel no cuentan." />
      <div className="flex flex-wrap gap-2">
        {Object.entries(RANGES).map(([k, v]) => (
          <Link key={k} href={`?dias=${k}`} className={`chip ${days === Number(k) ? "chip-active" : ""}`}>{v}</Link>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Visitantes" value={visitors.toLocaleString("es-MX")} icon="user" />
        <Stat label="Páginas vistas" value={views.toLocaleString("es-MX")} icon="grid" />
        <Stat label="Páginas por visitante" value={visitors ? (views / visitors).toFixed(1) : "0"} icon="chart" />
        <Stat label="En este momento" value={Number(online?.n ?? 0)} icon="sparkle" />
      </div>
      <p className="text-sm text-muted">
        De los visitantes: {(kind.NONE ?? 0).toLocaleString("es-MX")} sin cuenta, {(kind.BRAND ?? 0).toLocaleString("es-MX")} con cuenta de marca y{" "}
        {(kind.SHOP ?? 0).toLocaleString("es-MX")} con cuenta de comercio.
      </p>

      {days > 1 && (
        <section className="card space-y-3">
          <h2 className="text-lg font-bold">Visitantes por día</h2>
          <div className="flex h-44 items-end gap-0.5" role="img" aria-label="Visitantes por día">
            {series.map((s) => (
              <div key={s.day} className="group relative flex h-full flex-1 items-end">
                <div className="w-full rounded-t bg-brand-500 transition group-hover:bg-brand-400" style={{ height: `${Math.max(s.visitors ? 3 : 0, (s.visitors / peak) * 100)}%` }} />
                <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 hidden -translate-x-1/2 rounded-xl bg-surface px-3 py-2 text-xs whitespace-nowrap shadow-lift ring-1 ring-line group-hover:block">
                  <div className="font-semibold">{label(s.day)}</div>
                  <div>{s.visitors} visitantes · {s.views} páginas</div>
                </div>
              </div>
            ))}
          </div>
          <div className="flex justify-between text-xs text-muted"><span>{label(series[0].day)}</span><span>Máximo: {peak} en un día</span><span>{label(series[series.length - 1].day)}</span></div>
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Ranking title="Páginas más vistas" rows={topPages} empty="Aún no hay visitas en este periodo." />
        <Ranking title="De dónde llegan (páginas vistas)" rows={refs.map((r) => ({ label: r.referrer ?? "", n: r._count }))} empty="Todos llegaron directo (escribiendo la dirección o desde un link en WhatsApp)." />
        <Ranking title="Ciudades (páginas vistas)" rows={places.map((p) => ({ label: [p.city, p.region, p.country].filter(Boolean).join(", ") || "Sin dato", n: p._count }))} empty="Sin datos de ciudad todavía." />
        <Ranking title="Dispositivo (visitantes)" rows={devices.map((d) => ({ label: DEVICE_LABEL[d.device] ?? d.device, n: Number(d.visitors) }))} empty="Sin visitas." />
      </div>
    </div>
  );
}
