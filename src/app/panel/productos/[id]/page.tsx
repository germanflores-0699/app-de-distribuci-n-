import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireBrand } from "@/lib/auth";
import { matchPlaces } from "@/lib/match";
import { splitList } from "@/lib/text";
import PlacesMap from "@/components/PlacesMapLoader";
import { setCategory } from "../actions";
import { SHOP_TYPES } from "@/lib/shop-types";
import { STATE_NAMES } from "@/lib/geo";
import { TRIAL_STATUS, whatsappLink } from "@/lib/trials";
import { headers } from "next/headers";

const RADII = [5, 10, 25, 50];
type Scope = "nacional" | "estado" | "cerca";

export default async function ProductPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ alcance?: string; estado?: string; radio?: string }>;
}) {
  const user = await requireBrand();
  const { id } = await params;
  const sp = await searchParams;
  const scope: Scope = sp.alcance === "estado" || sp.alcance === "cerca" ? sp.alcance : "nacional";
  const radiusKm = scope === "cerca" ? (RADII.includes(Number(sp.radio)) ? Number(sp.radio) : 10) : null;

  const product = await db.product.findFirst({
    where: { id, organizationId: user.organizationId },
    include: { category: true },
  });
  if (!product) notFound();
  const org = user.organization;
  const origin = { lat: org.lat ?? 19.4326, lng: org.lng ?? -99.1332 };
  // Estados a los que envía la marca; el alcance "estado" solo ofrece esos.
  const coveredStates = org.shipsNationwide ? STATE_NAMES : splitList(org.shipStates);
  const selectedState =
    scope === "estado"
      ? coveredStates.find((s) => s === sp.estado) ?? coveredStates.find((s) => s === org.state) ?? coveredStates[0]
      : null;

  const placeWhere =
    scope === "estado"
      ? { state: selectedState ?? "" }
      : org.shipsNationwide || scope === "cerca"
        ? {}
        : { state: { in: coveredStates } };

  const [categories, places, similar, invite, trials] = await Promise.all([
    db.category.findMany({ orderBy: { name: "asc" } }),
    db.place.findMany({ where: placeWhere, include: { claimedBy: true } }),
    product.categoryId
      ? db.product.findMany({
          where: { categoryId: product.categoryId, published: true, NOT: { organizationId: org.id } },
          include: { organization: true },
          take: 12,
        })
      : Promise.resolve([]),
    db.inviteLink.findFirst({ where: { organizationId: org.id, kind: "SHOP" } }),
    db.trialRequest.findMany({ where: { brandId: org.id }, orderBy: { createdAt: "asc" }, select: { shopId: true, status: true } }),
  ]);

  const matches = product.category
    ? matchPlaces(origin, splitList(product.category.shopTypes), places, radiusKm)
    : [];
  const trialByShop = new Map(trials.map((t) => [t.shopId, t.status])); // la más reciente gana
  const h = await headers();
  const link = invite ? `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}/registro/${invite.token}` : null;
  const statesInResults = new Set(matches.map((m) => m.state)).size;
  const where =
    scope === "cerca" ? `en ${radiusKm} km alrededor de ${org.city}` : scope === "estado" ? `en ${selectedState}` : org.shipsNationwide ? "en toda la República" : "en los estados a los que envías";
  const href = (q: Record<string, string>) => `?${new URLSearchParams(q)}`;

  return (
    <div className="space-y-8">
      <div>
        <Link href="/panel" className="text-sm text-stone-500 hover:text-black">← Tus productos</Link>
        <h1 className="mt-1 text-3xl font-bold">{product.name}</h1>
        <p className="text-stone-600">{product.description}</p>
      </div>

      <section className="card space-y-3">
        <h2 className="font-semibold">Categoría</h2>
        <p>
          <span className="text-lg">{product.category?.name ?? "Sin categoría"}</span>
          <span className="ml-2 text-sm text-stone-500">
            ({product.categorySource === "claude" ? "sugerida por Claude" : product.categorySource === "manual" ? "elegida por ti" : "sugerida por palabras clave"})
          </span>
        </p>
        {product.categoryReason && <p className="text-sm text-stone-600">{product.categoryReason}</p>}
        <form action={setCategory} className="flex flex-wrap gap-2">
          <input type="hidden" name="productId" value={product.id} />
          <select name="categoryId" defaultValue={product.categoryId ?? ""} className="input max-w-xs">
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <button className="btn-secondary">Cambiar categoría</button>
        </form>
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-end gap-3">
          <h2 className="text-xl font-semibold">Puntos de venta donde encaja</h2>
          <div className="ml-auto flex flex-wrap gap-1">
            {([
              ["nacional", org.shipsNationwide ? "Toda la República" : "Donde envío"],
              ["estado", "Por estado"],
              ["cerca", "Cerca de mí"],
            ] as const).map(([k, label]) => (
              <Link key={k} href={href({ alcance: k })}
                className={`rounded-lg px-3 py-1 text-sm ${k === scope ? "bg-emerald-700 text-white" : "bg-stone-200"}`}>
                {label}
              </Link>
            ))}
          </div>
        </div>
        {scope === "estado" && (
          <form className="flex gap-2">
            <input type="hidden" name="alcance" value="estado" />
            <select name="estado" defaultValue={selectedState ?? ""} className="input max-w-xs">
              {coveredStates.map((s) => <option key={s}>{s}</option>)}
            </select>
            <button className="btn-secondary">Ver</button>
          </form>
        )}
        {scope === "cerca" && (
          <div className="flex gap-1">
            {RADII.map((r) => (
              <Link key={r} href={href({ alcance: "cerca", radio: String(r) })}
                className={`rounded-lg px-3 py-1 text-sm ${r === radiusKm ? "bg-emerald-700 text-white" : "bg-stone-200"}`}>
                {r} km
              </Link>
            ))}
          </div>
        )}
        <p className="text-sm text-stone-600">
          {matches.length} negocios donde encaja tu producto {where}
          {scope !== "cerca" && statesInResults > 1 ? `, en ${statesInResults} estados` : ""}. Ordenados por afinidad:{" "}
          {scope === "cerca" ? "tipo de negocio, cercanía y reputación." : "tipo de negocio y reputación (la distancia no cuenta porque envías)."}
        </p>
        <PlacesMap center={origin} radiusKm={radiusKm} points={matches.map((m) => ({ id: m.id, name: m.name, city: m.city, lat: m.lat, lng: m.lng, score: m.score, distanceKm: m.distanceKm }))} />
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-stone-500">
              <tr>
                <th className="py-2">Negocio</th>
                <th>Tipo</th>
                <th>Ciudad</th>
                <th>Distancia</th>
                <th>Afinidad</th>
                <th>Contigo</th>
              </tr>
            </thead>
            <tbody>
              {matches.map((m) => (
                <tr key={m.id} className="border-t border-stone-200">
                  <td className="py-2 font-medium">{m.name}</td>
                  <td>{m.fitTypes.map((t) => SHOP_TYPES[t] ?? t).join(", ")}</td>
                  <td>{m.city}{m.state && m.state !== m.city ? `, ${m.state}` : ""}</td>
                  <td className="whitespace-nowrap">{m.distanceKm < 10 ? m.distanceKm.toFixed(1) : Math.round(m.distanceKm)} km</td>
                  <td>{m.score}/100</td>
                  <td className="whitespace-nowrap"><Relation place={m} trialStatus={m.claimedBy ? trialByShop.get(m.claimedBy.id) : undefined} brandId={org.id} brandName={org.name} link={link} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Productos similares en el mercado</h2>
        {similar.length === 0 ? (
          <p className="text-stone-600">Todavía no hay otras marcas en esta categoría. Eres de las primeras.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {similar.map((s) => (
              <div key={s.id} className="card">
                <div className="font-semibold">{s.name}</div>
                <div className="text-sm text-stone-500">{s.organization.name} · {s.organization.city}</div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

/** Qué relación tiene el negocio con la marca: prueba en curso, registrado o por invitar. */
function Relation({
  place,
  trialStatus,
  brandId,
  brandName,
  link,
}: {
  place: { phone: string | null; claimedBy: { invitedById: string | null } | null };
  trialStatus?: string;
  brandId: string;
  brandName: string;
  link: string | null;
}) {
  if (trialStatus) return <span className="text-emerald-800">Prueba: {TRIAL_STATUS[trialStatus]}</span>;
  if (place.claimedBy) {
    return <span className="text-stone-600">{place.claimedBy.invitedById === brandId ? "Registrado con tu link" : "En la plataforma"}</span>;
  }
  const wa = link
    ? whatsappLink(place.phone, `Hola, somos ${brandName}. Nos gustaría que prueben nuestro producto en su negocio. Pueden pedir su prueba aquí: ${link}`)
    : null;
  return wa ? (
    <a href={wa} target="_blank" rel="noreferrer" className="underline">Invitar por WhatsApp</a>
  ) : (
    <span className="text-stone-400">Sin WhatsApp</span>
  );
}
