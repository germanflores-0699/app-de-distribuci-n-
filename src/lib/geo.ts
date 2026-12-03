/** Distancia en kilómetros entre dos coordenadas (fórmula de haversine). */
export function distanceKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Ciudades de lanzamiento con su centro, para ubicar marcas sin coordenadas. */
export const CITIES: Record<string, { lat: number; lng: number; state: string }> = {
  "Ciudad de México": { lat: 19.4326, lng: -99.1332, state: "CDMX" },
  Torreón: { lat: 25.5428, lng: -103.4068, state: "Coahuila" },
};
