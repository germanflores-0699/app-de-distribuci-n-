import { db } from "./db";

/**
 * Proveedores del directorio de comercios (patrón "provider").
 * Hoy: Google Places (si hay llave). Después se pueden agregar Foursquare, Yelp o CSV.
 */
export type DiscoveredPlace = {
  externalId: string;
  name: string;
  address?: string;
  lat: number;
  lng: number;
  types: string[];
  rating?: number;
  reviews?: number;
  phone?: string;
  website?: string;
};

export interface PlacesProvider {
  name: string;
  search(query: string, center: { lat: number; lng: number }, radiusM: number): Promise<DiscoveredPlace[]>;
}

/** Google Places API (New), Text Search. Requiere GOOGLE_PLACES_API_KEY. */
export const googlePlaces: PlacesProvider = {
  name: "google",
  async search(query, center, radiusM) {
    const key = process.env.GOOGLE_PLACES_API_KEY;
    if (!key) throw new Error("Falta GOOGLE_PLACES_API_KEY");
    const res = await fetch("https://places.googleapis.com/v1/places:searchText", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": key,
        "X-Goog-FieldMask":
          "places.id,places.displayName,places.formattedAddress,places.location,places.types,places.rating,places.userRatingCount,places.nationalPhoneNumber,places.websiteUri,places.businessStatus",
      },
      body: JSON.stringify({
        textQuery: query,
        languageCode: "es",
        regionCode: "MX",
        locationBias: { circle: { center: { latitude: center.lat, longitude: center.lng }, radius: radiusM } },
      }),
    });
    if (!res.ok) throw new Error(`Google Places respondió ${res.status}`);
    const data = (await res.json()) as {
      places?: Array<{
        id: string;
        displayName?: { text: string };
        formattedAddress?: string;
        location: { latitude: number; longitude: number };
        types?: string[];
        rating?: number;
        userRatingCount?: number;
        nationalPhoneNumber?: string;
        websiteUri?: string;
        businessStatus?: string;
      }>;
    };
    return (data.places ?? [])
      .filter((p) => p.businessStatus !== "CLOSED_PERMANENTLY")
      .map((p) => ({
        externalId: p.id,
        name: p.displayName?.text ?? "Sin nombre",
        address: p.formattedAddress,
        lat: p.location.latitude,
        lng: p.location.longitude,
        types: p.types ?? [],
        rating: p.rating,
        reviews: p.userRatingCount,
        phone: p.nationalPhoneNumber,
        website: p.websiteUri,
      }));
  },
};

/** Guarda lo descubierto sin duplicar (por externalId). Devuelve cuántos son nuevos. */
export async function savePlaces(
  provider: PlacesProvider,
  found: DiscoveredPlace[],
  city: string,
  state: string,
  extraTypes: string[],
): Promise<number> {
  let created = 0;
  for (const p of found) {
    const exists = await db.place.findUnique({ where: { externalId: p.externalId } });
    if (exists) continue;
    await db.place.create({
      data: {
        source: provider.name,
        externalId: p.externalId,
        name: p.name,
        address: p.address,
        city,
        state,
        lat: p.lat,
        lng: p.lng,
        types: [...new Set([...extraTypes, ...p.types])].join(","),
        rating: p.rating,
        reviews: p.reviews,
        phone: p.phone,
        website: p.website,
      },
    });
    created++;
  }
  return created;
}
