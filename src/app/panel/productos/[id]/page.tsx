import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireBrand } from "@/lib/auth";
import { matchPlaces } from "@/lib/match";
import { splitList } from "@/lib/text";
import PlacesMap from "@/components/PlacesMapLoader";
import { setCategory } from "../actions";
import { SHOP_TYPES } from "@/lib/shop-types";

const RADII = [5, 10, 25, 50];

export default async function ProductPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ radio?: string }>;
}) {
  const user = await requireBrand();
  const { id } = await params;
  const radiusKm = RADII.includes(Number((await searchParams).radio)) ? Number((await searchParams).radio) : 10;

  const product = await db.product.findFirst({
    where: { id, organizationId: user.organizationId },
    include: { category: true },
  });
  if (!product) notFound();
  const org = user.organization;
  const origin = { lat: org.lat ?? 19.4326, lng: org.lng ?? -99.1332 };

  const [categories, places, similar] = await Promise.all([
    db.category.findMany({ orderBy: { name: "asc" } }),
    db.place.findMany(),
    product.categoryId
      ? db.product.findMany({
          where: { categoryId: product.categoryId, published: true, NOT: { organizationId: org.id } },
          include: { organization: true },
          take: 12,
        })
      : Promise.resolve([]),
  ]);

  const matches = product.category
    ? matchPlaces(origin, splitList(product.category.shopTypes), places, radiusKm)
    : [];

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
          <h2 className="text-xl font-semibold">Puntos de venta cerca de ti</h2>
          <div className="ml-auto flex gap-1">
            {RADII.map((r) => (
              <Link
                key={r}
                href={`?radio=${r}`}
                className={`rounded-lg px-3 py-1 text-sm ${r === radiusKm ? "bg-emerald-700 text-white" : "bg-stone-200"}`}
              >
                {r} km
              </Link>
            ))}
          </div>
        </div>
        <p className="text-sm text-stone-600">
          {matches.length} comercios donde encaja tu producto, en {radiusKm} km alrededor de {org.city}.
          Ordenados por afinidad: tipo de comercio, cercanía y reputación.
        </p>
        <PlacesMap center={origin} radiusKm={radiusKm} points={matches.map((m) => ({ id: m.id, name: m.name, lat: m.lat, lng: m.lng, score: m.score, distanceKm: m.distanceKm }))} />
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-stone-500">
              <tr>
                <th className="py-2">Comercio</th>
                <th>Tipo</th>
                <th>Distancia</th>
                <th>Afinidad</th>
              </tr>
            </thead>
            <tbody>
              {matches.map((m) => (
                <tr key={m.id} className="border-t border-stone-200">
                  <td className="py-2 font-medium">{m.name}</td>
                  <td>{m.fitTypes.map((t) => SHOP_TYPES[t] ?? t).join(", ")}</td>
                  <td>{m.distanceKm.toFixed(1)} km</td>
                  <td>{m.score}/100</td>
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
