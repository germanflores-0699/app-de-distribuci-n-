"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { CITIES } from "@/lib/geo";
import { googlePlaces, savePlaces } from "@/lib/places";
import { SHOP_TYPES } from "@/lib/shop-types";

/** Busca comercios reales con Google Places y los agrega al directorio sin duplicar. */
export async function discover(_: string | null, form: FormData): Promise<string | null> {
  const user = await requireUser();
  const city = String(form.get("city"));
  const shopType = String(form.get("shopType"));
  const center = CITIES[city];
  if (!center || !SHOP_TYPES[shopType]) return "Elige ciudad y tipo de comercio.";
  if (!process.env.GOOGLE_PLACES_API_KEY) return "Falta la llave de Google Places (GOOGLE_PLACES_API_KEY).";

  try {
    const found = await googlePlaces.search(`${SHOP_TYPES[shopType]} en ${city}`, center, 15000);
    const created = await savePlaces(googlePlaces, found, city, center.state, [shopType]);
    await db.usageEvent.create({ data: { organizationId: user.organizationId, kind: "places_search" } });
    revalidatePath("/panel/directorio");
    revalidatePath("/panel/prospectos");
    return `Encontrados ${found.length}, nuevos en el directorio: ${created}.`;
  } catch (e) {
    return e instanceof Error ? e.message : "No se pudo buscar.";
  }
}
