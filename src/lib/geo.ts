import { normalize } from "./text";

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

/** Los 32 estados de México con las coordenadas de su capital, para ubicar a quien no tiene coordenadas. */
export const MX_STATES: Record<string, { capital: string; lat: number; lng: number }> = {
  Aguascalientes: { capital: "Aguascalientes", lat: 21.8853, lng: -102.2916 },
  "Baja California": { capital: "Mexicali", lat: 32.6245, lng: -115.4523 },
  "Baja California Sur": { capital: "La Paz", lat: 24.1426, lng: -110.3128 },
  Campeche: { capital: "Campeche", lat: 19.8301, lng: -90.5349 },
  Chiapas: { capital: "Tuxtla Gutiérrez", lat: 16.7516, lng: -93.1161 },
  Chihuahua: { capital: "Chihuahua", lat: 28.6353, lng: -106.0889 },
  "Ciudad de México": { capital: "Ciudad de México", lat: 19.4326, lng: -99.1332 },
  Coahuila: { capital: "Saltillo", lat: 25.4232, lng: -101.0053 },
  Colima: { capital: "Colima", lat: 19.2452, lng: -103.7241 },
  Durango: { capital: "Durango", lat: 24.0277, lng: -104.6532 },
  "Estado de México": { capital: "Toluca", lat: 19.2826, lng: -99.6557 },
  Guanajuato: { capital: "Guanajuato", lat: 21.019, lng: -101.2574 },
  Guerrero: { capital: "Chilpancingo", lat: 17.5515, lng: -99.5006 },
  Hidalgo: { capital: "Pachuca", lat: 20.1011, lng: -98.7591 },
  Jalisco: { capital: "Guadalajara", lat: 20.6597, lng: -103.3496 },
  Michoacán: { capital: "Morelia", lat: 19.706, lng: -101.195 },
  Morelos: { capital: "Cuernavaca", lat: 18.9242, lng: -99.2216 },
  Nayarit: { capital: "Tepic", lat: 21.5042, lng: -104.8946 },
  "Nuevo León": { capital: "Monterrey", lat: 25.6866, lng: -100.3161 },
  Oaxaca: { capital: "Oaxaca", lat: 17.0732, lng: -96.7266 },
  Puebla: { capital: "Puebla", lat: 19.0414, lng: -98.2063 },
  Querétaro: { capital: "Querétaro", lat: 20.5888, lng: -100.3899 },
  "Quintana Roo": { capital: "Chetumal", lat: 18.5001, lng: -88.2961 },
  "San Luis Potosí": { capital: "San Luis Potosí", lat: 22.1565, lng: -100.9855 },
  Sinaloa: { capital: "Culiacán", lat: 24.8091, lng: -107.394 },
  Sonora: { capital: "Hermosillo", lat: 29.0729, lng: -110.9559 },
  Tabasco: { capital: "Villahermosa", lat: 17.9895, lng: -92.9475 },
  Tamaulipas: { capital: "Ciudad Victoria", lat: 23.7369, lng: -99.1411 },
  Tlaxcala: { capital: "Tlaxcala", lat: 19.3139, lng: -98.2404 },
  Veracruz: { capital: "Xalapa", lat: 19.5438, lng: -96.9102 },
  Yucatán: { capital: "Mérida", lat: 20.9674, lng: -89.5926 },
  Zacatecas: { capital: "Zacatecas", lat: 22.7709, lng: -102.5832 },
};

export const STATE_NAMES = Object.keys(MX_STATES);

/** Ciudades principales (además de las capitales), para ubicar mejor y para buscar en Google Places. */
export const CITIES: Record<string, { lat: number; lng: number; state: string }> = {
  "Ciudad de México": { lat: 19.4326, lng: -99.1332, state: "Ciudad de México" },
  Torreón: { lat: 25.5428, lng: -103.4068, state: "Coahuila" },
  Guadalajara: { lat: 20.6597, lng: -103.3496, state: "Jalisco" },
  Monterrey: { lat: 25.6866, lng: -100.3161, state: "Nuevo León" },
  Puebla: { lat: 19.0414, lng: -98.2063, state: "Puebla" },
  Querétaro: { lat: 20.5888, lng: -100.3899, state: "Querétaro" },
  Mérida: { lat: 20.9674, lng: -89.5926, state: "Yucatán" },
  Tijuana: { lat: 32.5149, lng: -117.0382, state: "Baja California" },
  León: { lat: 21.1221, lng: -101.6827, state: "Guanajuato" },
  Cancún: { lat: 21.1619, lng: -86.8515, state: "Quintana Roo" },
  "Gómez Palacio": { lat: 25.5611, lng: -103.4983, state: "Durango" },
  "Ciudad Juárez": { lat: 31.6904, lng: -106.4245, state: "Chihuahua" },
  "San Pedro Garza García": { lat: 25.6573, lng: -100.4029, state: "Nuevo León" },
  Zapopan: { lat: 20.7214, lng: -103.3918, state: "Jalisco" },
};

/** Coordenadas aproximadas: la ciudad si la conocemos, si no la capital del estado. */
export function locate(city: string, state: string): { lat: number; lng: number } {
  const key = normalize(city);
  const known = Object.entries(CITIES).find(([name, c]) => normalize(name) === key && c.state === state);
  if (known) return { lat: known[1].lat, lng: known[1].lng };
  const capital = MX_STATES[state] ?? MX_STATES["Ciudad de México"];
  return { lat: capital.lat, lng: capital.lng };
}

/** Estado más probable para unas coordenadas: el de la ciudad conocida (o capital) más cercana. */
export function nearestState(point: { lat: number; lng: number }): string {
  const candidates = [
    ...Object.values(CITIES).map((c) => ({ lat: c.lat, lng: c.lng, state: c.state })),
    ...Object.entries(MX_STATES).map(([state, c]) => ({ lat: c.lat, lng: c.lng, state })),
  ];
  let best = candidates[0];
  let bestKm = Infinity;
  for (const c of candidates) {
    const d = distanceKm(point, c);
    if (d < bestKm) {
      bestKm = d;
      best = c;
    }
  }
  return best.state;
}

/** Caja de coordenadas que contiene un círculo de radiusKm (para filtrar en la base de datos). */
export function boundingBox(center: { lat: number; lng: number }, radiusKm: number) {
  const dLat = radiusKm / 111;
  const dLng = radiusKm / (111 * Math.cos((center.lat * Math.PI) / 180));
  return { minLat: center.lat - dLat, maxLat: center.lat + dLat, minLng: center.lng - dLng, maxLng: center.lng + dLng };
}
