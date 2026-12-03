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
 * dentro del radio, ordenados por un score de 0 a 100 (afinidad, cercanía y reputación).
 */
export function matchPlaces<P extends PlaceLike>(
  origin: { lat: number; lng: number },
  categoryShopTypes: string[],
  places: P[],
  radiusKm: number,
): PlaceMatch<P>[] {
  const wanted = new Set(categoryShopTypes);
  return places
    .map((p) => {
      const fitTypes = splitList(p.types).filter((t) => wanted.has(t));
      const d = distanceKm(origin, p);
      const affinity = Math.min(1, fitTypes.length / 2) * 50; // hasta 50 pts
      const proximity = Math.max(0, 1 - d / radiusKm) * 30; // hasta 30 pts
      const reputation =
        ((p.rating ?? 0) / 5) * 15 + Math.min(1, (p.reviews ?? 0) / 500) * 5; // hasta 20 pts
      return { ...p, distanceKm: d, fitTypes, score: Math.round(affinity + proximity + reputation) };
    })
    .filter((p) => p.fitTypes.length > 0 && p.distanceKm <= radiusKm)
    .sort((a, b) => b.score - a.score);
}
