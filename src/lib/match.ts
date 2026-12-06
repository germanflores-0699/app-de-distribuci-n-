import { distanceKm } from "./geo";
import { splitList } from "./text";

export type PlaceLike = {
  id: string;
  name: string;
  lat: number;
  lng: number;
  types: string;
  rating: number | null;
  reviews: number | null;
};

export type PlaceMatch<P extends PlaceLike> = P & { distanceKm: number; score: number; fitTypes: string[] };

/**
 * Comercios donde encaja un producto: los que tienen un tipo compatible con su categoría,
 * ordenados por un score de 0 a 100.
 *
 * - Con radio (búsqueda "cerca de mí"): tipo de comercio 50, cercanía 30, reputación 20.
 * - Sin radio (estado o toda la República): la distancia no cuenta, porque la marca envía a
 *   todo el país. Solo tipo de comercio (71) y reputación (29).
 */
export function matchPlaces<P extends PlaceLike>(
  origin: { lat: number; lng: number },
  categoryShopTypes: string[],
  places: P[],
  radiusKm: number | null,
): PlaceMatch<P>[] {
  const wanted = new Set(categoryShopTypes);
  return places
    .map((p) => {
      const fitTypes = splitList(p.types).filter((t) => wanted.has(t));
      const d = distanceKm(origin, p);
      const affinity = Math.min(1, fitTypes.length / 2) * 50; // hasta 50 pts
      const reputation =
        ((p.rating ?? 0) / 5) * 15 + Math.min(1, (p.reviews ?? 0) / 500) * 5; // hasta 20 pts
      const score =
        radiusKm == null
          ? ((affinity + reputation) * 100) / 70
          : affinity + Math.max(0, 1 - d / radiusKm) * 30 + reputation; // cercanía hasta 30 pts
      return { ...p, distanceKm: d, fitTypes, score: Math.round(score) };
    })
    .filter((p) => p.fitTypes.length > 0 && (radiusKm == null || p.distanceKm <= radiusKm))
    .sort((a, b) => b.score - a.score);
}
