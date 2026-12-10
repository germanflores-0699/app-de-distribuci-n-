/**
 * Fuente de comercios para México (Place.country = "MX").
 * DENUE del INEGI: el directorio oficial de negocios de México (unos 5 millones, toda la República).
 * Es gratis; solo pide una clave (token) que se saca con un correo en
 * https://www.inegi.org.mx/app/api/denue/tokenVerify/tokenverify.html y va en INEGI_DENUE_TOKEN.
 * Documentación: https://www.inegi.org.mx/servicios/api_denue.html
 */

const BASE = process.env.INEGI_DENUE_BASE ?? "https://www.inegi.org.mx/app/api/denue/v1/consulta"; // se puede cambiar solo para pruebas

/** Claves del INEGI para cada estado (01 a 32), con los mismos nombres que MX_STATES. */
export const STATE_CODES: Record<string, string> = {
  Aguascalientes: "01",
  "Baja California": "02",
  "Baja California Sur": "03",
  Campeche: "04",
  Coahuila: "05",
  Colima: "06",
  Chiapas: "07",
  Chihuahua: "08",
  "Ciudad de México": "09",
  Durango: "10",
  Guanajuato: "11",
  Guerrero: "12",
  Hidalgo: "13",
  Jalisco: "14",
  "Estado de México": "15",
  Michoacán: "16",
  Morelos: "17",
  Nayarit: "18",
  "Nuevo León": "19",
  Oaxaca: "20",
  Puebla: "21",
  Querétaro: "22",
  "Quintana Roo": "23",
  "San Luis Potosí": "24",
  Sinaloa: "25",
  Sonora: "26",
  Tabasco: "27",
  Tamaulipas: "28",
  Tlaxcala: "29",
  Veracruz: "30",
  Yucatán: "31",
  Zacatecas: "32",
};

/**
 * Clases de actividad del INEGI (SCIAN 2018) que corresponden a cada tipo de comercio de Mu9.
 * Un tipo puede abarcar varias clases (ej. "restaurante" son varias).
 */
export const SCIAN_BY_SHOP_TYPE: Record<string, string[]> = {
  healthy_market: ["464113", "461190"], // naturistas y complementos; otros alimentos
  cafe: ["722515"], // cafeterías, fuentes de sodas, neverías
  gym: ["713943"], // centros de acondicionamiento físico
  sports_club: ["713941"], // clubes deportivos
  juice_bar: ["722515"], // el INEGI los registra junto con cafeterías y neverías
  supermarket: ["462111", "462112"], // supermercados y minisupers
  convenience_store: ["461110"], // abarrotes y misceláneas
  bakery: ["311812"], // panificación tradicional
  restaurant: ["722511", "722513", "722514", "722517", "722518", "722519"],
  bar: ["722412"], // bares y cantinas
  beauty_salon: ["812110"], // salones de belleza y peluquerías
  pet_store: ["465911"], // mascotas
  boutique: ["463211"], // ropa
};

/** Tipos de comercio de Mu9 que se pueden traer del INEGI. */
export const DENUE_SHOP_TYPES = Object.keys(SCIAN_BY_SHOP_TYPE);

export type DenuePlace = {
  externalId: string;
  name: string;
  address?: string;
  neighborhood?: string;
  postalCode?: string;
  city: string;
  lat: number;
  lng: number;
  phone?: string;
  email?: string;
  website?: string;
  activity?: string;
  size?: string;
};

const SMALL_WORDS = new Set(["de", "del", "la", "las", "el", "los", "y", "e", "en", "a", "o", "con", "sa", "cv", "por"]);

/** "CAFETERIA LA ESQUINA DEL BARRIO" → "Cafeteria la Esquina del Barrio". Deja las siglas cortas (OXXO, SA). */
export function titleCase(text: string): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean !== clean.toUpperCase()) return clean; // ya viene con mayúsculas y minúsculas
  return clean
    .toLowerCase()
    .split(" ")
    .map((w, i) => {
      if (i > 0 && SMALL_WORDS.has(w)) return w;
      if (/^[a-z]{1,4}$/.test(w) && !/[aeiouáéíóú]/.test(w)) return w.toUpperCase(); // siglas sin vocales
      return w.charAt(0).toUpperCase() + w.slice(1);
    })
    .join(" ");
}

/** Lee un campo sin importar mayúsculas (el INEGI no siempre usa las mismas). */
function field(row: Record<string, unknown>, ...names: string[]): string | undefined {
  for (const name of names) {
    const key = Object.keys(row).find((k) => k.toLowerCase() === name.toLowerCase());
    const v = key ? row[key] : undefined;
    if (v != null && String(v).trim() !== "") return String(v).trim();
  }
  return undefined;
}

/** Teléfono a 10 dígitos si se puede; si no, como venga. */
function cleanPhone(raw?: string): string | undefined {
  if (!raw) return undefined;
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 10) return digits;
  if (digits.length === 12 && digits.startsWith("52")) return digits.slice(2);
  return digits.length >= 7 ? digits : undefined;
}

function cleanEmail(raw?: string): string | undefined {
  const e = raw?.toLowerCase().trim();
  return e && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) ? e : undefined;
}

function cleanWebsite(raw?: string): string | undefined {
  const w = raw?.toLowerCase().trim();
  if (!w || !w.includes(".")) return undefined;
  return w.startsWith("http") ? w : `https://${w}`;
}

/** Convierte un registro del DENUE en un comercio de Mu9. Devuelve null si no trae ubicación. */
export function parseDenueRow(row: Record<string, unknown>): DenuePlace | null {
  const id = field(row, "Id", "id");
  const lat = Number(field(row, "Latitud"));
  const lng = Number(field(row, "Longitud"));
  const rawName = field(row, "Nombre") ?? field(row, "Razon_social");
  if (!id || !rawName || !Number.isFinite(lat) || !Number.isFinite(lng) || lat === 0 || lng === 0) return null;

  // Ubicacion viene como "LOCALIDAD, Municipio, ESTADO"; la ciudad es el municipio.
  const parts = (field(row, "Ubicacion") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  const city = titleCase(parts.length >= 3 ? parts[parts.length - 2] : parts[0] ?? "");
  const street = [field(row, "Tipo_vialidad"), field(row, "Calle"), field(row, "Num_Exterior")]
    .filter((s) => s && s !== "0" && s.toUpperCase() !== "NINGUNO")
    .join(" ");

  return {
    externalId: `denue:${id}`,
    name: titleCase(rawName),
    address: street ? titleCase(street) : undefined,
    neighborhood: field(row, "Colonia") ? titleCase(field(row, "Colonia")!) : undefined,
    postalCode: field(row, "CP"),
    city: city || "Sin municipio",
    lat,
    lng,
    phone: cleanPhone(field(row, "Telefono")),
    email: cleanEmail(field(row, "Correo_e")),
    website: cleanWebsite(field(row, "Sitio_internet")),
    activity: field(row, "Clase_actividad"),
    size: field(row, "Estrato"),
  };
}

async function getJson(url: string): Promise<unknown> {
  const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(45000) });
  const text = await res.text();
  if (!res.ok) throw new Error(`El INEGI respondió ${res.status}. Revisa la clave INEGI_DENUE_TOKEN.`);
  try {
    return JSON.parse(text);
  } catch {
    throw new Error("El INEGI no devolvió datos. Revisa que la clave INEGI_DENUE_TOKEN sea correcta.");
  }
}

function token(): string {
  const t = process.env.INEGI_DENUE_TOKEN;
  if (!t) throw new Error("Falta la clave del INEGI (INEGI_DENUE_TOKEN).");
  return encodeURIComponent(t);
}

/**
 * Una página de negocios de una clase de actividad en un estado (registros from..to, desde 1).
 * Usa BuscarAreaAct: estado / municipio / localidad / AGEB / manzana / sector / subsector / rama / clase / nombre / inicio / fin / id.
 */
export async function fetchDenuePage(
  stateCode: string,
  scian: string,
  from: number,
  to: number,
): Promise<{ places: DenuePlace[]; received: number }> {
  const url = `${BASE}/BuscarAreaAct/${stateCode}/0/0/0/0/0/0/0/${scian}/0/${from}/${to}/0/${token()}`;
  const data = await getJson(url);
  if (!Array.isArray(data)) return { places: [], received: 0 };
  const rows = data.filter((r): r is Record<string, unknown> => typeof r === "object" && r !== null);
  return { places: rows.map(parseDenueRow).filter((p): p is DenuePlace => p !== null), received: rows.length };
}

/** Tipos de comercio de Mu9 que cubre una clase del INEGI (ej. 722515 → cafe y juice_bar). */
export function shopTypesForScian(scian: string): string[] {
  return Object.entries(SCIAN_BY_SHOP_TYPE).filter(([, list]) => list.includes(scian)).map(([t]) => t);
}

/** Cuántos negocios tiene el INEGI de esa clase en ese estado. */
export async function countDenue(stateCode: string, scian: string): Promise<number | null> {
  const data = await getJson(`${BASE}/Cuantificar/${scian}/${stateCode}/0/${token()}`);
  if (!Array.isArray(data)) return null;
  const total = data.reduce((sum: number, r) => sum + (Number((r as Record<string, unknown>)?.Total) || 0), 0);
  return total;
}
