import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { CITIES } from "@/lib/geo";
import { SHOP_TYPES } from "@/lib/shop-types";
import { splitList } from "@/lib/text";
import { DiscoverForm } from "./discover-form";

export default async function Directory() {
  await requireUser();
  const places = await db.place.findMany({ orderBy: [{ city: "asc" }, { name: "asc" }], include: { claimedBy: true } });
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-extrabold tracking-tight">Directorio de comercios</h1>
      <DiscoverForm cities={Object.keys(CITIES)} shopTypes={SHOP_TYPES} enabled={Boolean(process.env.GOOGLE_PLACES_API_KEY)} />
      <p className="text-sm text-muted">{places.length} comercios. Los marcados “ejemplo” son ficticios, para probar.</p>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="text-muted">
            <tr><th className="py-2">Comercio</th><th>Ciudad</th><th>Tipo</th><th>Rating</th><th>Registrado</th></tr>
          </thead>
          <tbody>
            {places.map((p) => (
              <tr key={p.id} className="border-t border-line">
                <td className="py-2 font-medium">{p.name}</td>
                <td>{p.city}</td>
                <td>{splitList(p.types).filter((t) => SHOP_TYPES[t]).map((t) => SHOP_TYPES[t]).join(", ")}</td>
                <td>{p.rating ?? "—"}</td>
                <td>{p.claimedBy ? "Sí" : "No"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
