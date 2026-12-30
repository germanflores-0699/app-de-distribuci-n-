import { z } from "zod";
import { CITIES, MX_STATES, STATE_NAMES } from "./geo";
import { normalize } from "./text";
import type { EnviaAddress, Shipment } from "./envia";
import type { Stage } from "./tracking";

/**
 * Reglas de los envíos por paquetería que no tocan la base ni la red.
 *
 * QUIÉN PAGA: el comercio que recibe la prueba (decisión de Germán, 28 dic 2026). Paga con tarjeta el precio de la
 * paquetería más MU9_SHIPPING_FEE_MXN (0 por omisión), que sirve para cubrir la tarifa de Stripe de cada cobro.
 */
export function shippingFeeMxn(): number {
  const n = Number(process.env.MU9_SHIPPING_FEE_MXN);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

/** Paqueterías confiables con las que se cotiza (para sumar otra, agrégala aquí y en CARRIERS): clave de CARRIERS → código en Envia.com. */
export const LABEL_CARRIERS: Record<string, string> = {
  DHL: "dhl",
  ESTAFETA: "estafeta",
  FEDEX: "fedex",
  PAQUETEXPRESS: "paquetexpress",
};

/** Código de cada estado que pide Envia (docs.envia.com/docs/shipping-to-mexico). */
export const STATE_CODES: Record<string, string> = {
  Aguascalientes: "AG", "Baja California": "BC", "Baja California Sur": "BS", Campeche: "CM", Chiapas: "CS", Chihuahua: "CH",
  "Ciudad de México": "CX", Coahuila: "CO", Colima: "CL", Durango: "DG", "Estado de México": "EM", Guanajuato: "GT", Guerrero: "GR",
  Hidalgo: "HG", Jalisco: "JA", Michoacán: "MI", Morelos: "MO", Nayarit: "NA", "Nuevo León": "NL", Oaxaca: "OA", Puebla: "PU",
  Querétaro: "QT", "Quintana Roo": "QR", "San Luis Potosí": "SL", Sinaloa: "SI", Sonora: "SO", Tabasco: "TB", Tamaulipas: "TM",
  Tlaxcala: "TL", Veracruz: "VE", Yucatán: "YU", Zacatecas: "ZA",
};

/** "Av. Juárez 123-B int 4" → calle, número e interior. La marca lo revisa antes de comprar. */
export function splitAddress(address: string | null | undefined): { street: string; number: string; reference: string } {
  let rest = (address ?? "").trim().replace(/\s+/g, " ");
  let reference = "";
  const inside = rest.match(/[\s,]+((?:int(?:erior)?|local|loc|depto|dpto|departamento|piso|oficina|of)\b\.?.*)$/i);
  if (inside) {
    reference = inside[1];
    rest = rest.slice(0, inside.index).trim();
  }
  const m = rest.match(/^(.*?\D)[\s,]*(?:#|\bno\.?|\bn[uú]m(?:ero)?\.?)?\s*(\d+(?:\s?-?\s?[A-Za-z])?)$/i);
  if (!m) return { street: rest, number: "", reference };
  return { street: m[1].replace(/[\s,#]+$/, "").replace(/\s(?:no|n[uú]m)\.?$/i, ""), number: m[2].replace(/\s/g, ""), reference };
}

const digits10 = (v: unknown) => String(v ?? "").replace(/\D/g, "").replace(/^52(?=\d{10}$)/, "");
const num = (label: string, min: number, max: number) =>
  z.preprocess((v) => Number(String(v ?? "").replace(",", ".") || NaN), z.number({ invalid_type_error: `Escribe ${label}.` }).min(min, `Revisa ${label}.`).max(max, `Revisa ${label}: el máximo es ${max}.`));

const place = (who: string) => ({
  name: z.string().trim().min(2, `Escribe el nombre de quien ${who}.`).max(60),
  phone: z.preprocess(digits10, z.string().length(10, `El teléfono de quien ${who} debe tener 10 dígitos.`)),
  street: z.string().trim().min(2, `Escribe la calle de quien ${who}.`).max(80),
  number: z.string().trim().min(1, `Escribe el número exterior de quien ${who} (o S/N).`).max(12),
  reference: z.string().trim().max(80).default(""),
  neighborhood: z.string().trim().min(2, `Escribe la colonia de quien ${who}.`).max(60),
  postalCode: z.string().trim().regex(/^\d{5}$/, `El código postal de quien ${who} tiene 5 dígitos.`),
  city: z.string().trim().min(2, `Escribe la ciudad de quien ${who}.`).max(60),
  state: z.string().refine((s) => STATE_NAMES.includes(s), `Elige el estado de quien ${who}.`),
});

export const originSchema = z.object(place("envía"));
export const destinationSchema = z.object(place("recibe"));
export const parcelSchema = z.object({
  content: z.string().trim().min(3, "Escribe qué lleva el paquete.").max(60),
  weight: num("el peso en kilos", 0.1, 60),
  length: num("el largo en centímetros", 1, 150),
  width: num("el ancho en centímetros", 1, 150),
  height: num("el alto en centímetros", 1, 150),
});
export type PlaceData = z.infer<typeof originSchema>;
export type ParcelData = z.infer<typeof parcelSchema>;

export const PLACE_FIELDS = ["name", "phone", "street", "number", "reference", "neighborhood", "postalCode", "city", "state"] as const;
export const PARCEL_FIELDS = ["content", "weight", "length", "width", "height"] as const;

/** Lee del formulario lo que lleva la guía: "o_" es el origen, "d_" el destino y "p_" el paquete. */
export function parseShipment(form: FormData): { ok: true; origin: PlaceData; destination: PlaceData; parcel: ParcelData } | { ok: false; error: string } {
  const pick = (prefix: string, keys: readonly string[]) => Object.fromEntries(keys.map((k) => [k, String(form.get(prefix + k) ?? "")]));
  const o = originSchema.safeParse(pick("o_", PLACE_FIELDS));
  const d = destinationSchema.safeParse(pick("d_", PLACE_FIELDS));
  const p = parcelSchema.safeParse(pick("p_", PARCEL_FIELDS));
  if (!o.success) return { ok: false, error: o.error.issues[0].message };
  if (!d.success) return { ok: false, error: d.error.issues[0].message };
  if (!p.success) return { ok: false, error: p.error.issues[0].message };
  return { ok: true, origin: o.data, destination: d.data, parcel: p.data };
}

function toEnvia(p: PlaceData, company: string, email?: string): EnviaAddress {
  return {
    name: p.name, company, ...(email ? { email } : {}), phone: p.phone, phone_code: "MX", street: p.street, number: p.number,
    district: p.neighborhood, city: p.city, state: STATE_CODES[p.state], country: "MX", postalCode: p.postalCode,
    ...(p.reference ? { reference: p.reference } : {}),
  };
}

export function buildShipment(
  s: { origin: PlaceData; destination: PlaceData; parcel: ParcelData },
  brand: { name: string; email?: string },
  shop: { name: string; email: string },
): Shipment {
  const { content, weight, length, width, height } = s.parcel;
  return {
    origin: toEnvia(s.origin, brand.name, brand.email),
    destination: toEnvia(s.destination, shop.name, shop.email),
    packages: [{ type: "box", content, amount: 1, weight, weightUnit: "KG", lengthUnit: "CM", declaredValue: 0, dimensions: { length, width, height } }],
  };
}

type CarrierStatus = { stage: Stage | null; issue?: string; canceled?: boolean };

/** Estado de Envia → etapa del rastreo de Mu9. `issue` es lo que la marca tiene que atender. */
export function readStatus(status: string): CarrierStatus {
  const s = normalize(status);
  if (s === "delivered") return { stage: "DELIVERED" };
  if (s === "canceled" || s === "cancelled") return { stage: null, canceled: true };
  if (s === "out for delivery") return { stage: "OUT_FOR_DELIVERY" };
  if (/delivery attempts?$/.test(s)) return { stage: "OUT_FOR_DELIVERY", issue: "Intentaron entregar y no pudieron. El negocio debe estar al pendiente para recibirlo." };
  if (s === "picked up") return { stage: "SHIPPED" };
  if (s === "shipped") return { stage: "IN_TRANSIT" };
  const issue: Record<string, string> = {
    "pickup at office": "El paquete espera en la sucursal de la paquetería. El negocio tiene que pasar por él.",
    "address error": "La paquetería no encuentra la dirección. Llámales para corregirla.",
    undeliverable: "La paquetería no pudo entregar el paquete.",
    rejected: "El negocio rechazó el paquete.",
    returned: "El paquete viene de regreso.",
    "delivered at origin": "El paquete regresó a donde salió.",
    "return problem": "Hubo un problema al regresar el paquete.",
    redirected: "La paquetería cambió el destino del paquete.",
    delayed: "La paquetería avisa que va retrasado.",
    lost: "La paquetería reporta el paquete como perdido. Levanta el reclamo con ellos.",
    damaged: "La paquetería reporta el paquete dañado.",
  };
  // Todos estos solo pasan con el paquete ya en manos de la paquetería.
  return issue[s] ? { stage: "IN_TRANSIT", issue: issue[s] } : { stage: null };
}

/** Ciudad conocida dentro de lo que escribe la paquetería ("TORREON, COAH"), para ponerla en el mapa. */
export function cityIn(location: string | undefined): { city: string; state: string; lat: number; lng: number } | null {
  const text = ` ${normalize(location ?? "")} `;
  const capitals = Object.entries(MX_STATES).map(([state, c]) => ({ city: c.capital, state, lat: c.lat, lng: c.lng }));
  const known = [...Object.entries(CITIES).map(([city, c]) => ({ city, ...c })), ...capitals].sort((a, b) => b.city.length - a.city.length);
  return known.find((c) => text.includes(` ${normalize(c.city)} `)) ?? null;
}
