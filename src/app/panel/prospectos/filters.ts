import type { Prisma } from "@prisma/client";
import { STATE_NAMES, boundingBox, nearestState } from "@/lib/geo";
import { findCity } from "@/lib/mx-cities";
import { SHOP_TYPES } from "@/lib/shop-types";
import { splitList } from "@/lib/text";

export type Search = {
  estado?: string;
  ciudad?: string;
  tipo?: string;
  producto?: string;
  con?: string;
  ver?: string;
  p?: string;
  lat?: string; // ubicación de quien busca ("Usar mi ubicación")
  lng?: string;
  radio?: string; // km alrededor de esa ubicación
  buscar?: string; // ciudad que la marca escribió ("¿Qué ciudad quieres investigar?")
};

export const NEAR_RADII = [2, 5, 10, 25, 50];

export type Filters = {
  state: string;
  city: string;
  shopType: string;
  types: string[];
  fitTypes: string[];
  reach: "alguno" | "whatsapp" | "correo" | "todos";
  view: "pendientes" | "contactados" | "todos";
  page: number;
  near: { lat: number; lng: number; radiusKm: number } | null;
  /** Nombre de la ciudad buscada (si se escribió una), o null si se usa la ubicación de la persona. */
  searched: string | null;
  /** Lo que escribió y no reconocimos. */
  unknownCity: string | null;
};

function radiusOf(sp: Search, fallback: number): number {
  return NEAR_RADII.includes(Number(sp.radio)) ? Number(sp.radio) : fallback;
}

function readNear(sp: Search): Filters["near"] {
  const lat = Number(sp.lat);
  const lng = Number(sp.lng);
  // Solo coordenadas dentro de México (aprox.)
  if (!sp.lat || !sp.lng || !Number.isFinite(lat) || !Number.isFinite(lng) || lat < 14 || lat > 33 || lng < -119 || lng > -86) return null;
  const radiusKm = radiusOf(sp, 5);
  return { lat: Math.round(lat * 1e4) / 1e4, lng: Math.round(lng * 1e4) / 1e4, radiusKm };
}

/** Lee los filtros de la URL, con valores por omisión que tengan sentido para la marca. */
export function readFilters(
  sp: Search,
  orgState: string | null,
  product: { category: { shopTypes: string } | null } | null,
  orgCity: string | null = null,
): Filters {
  const fitTypes = product?.category ? splitList(product.category.shopTypes).filter((t) => SHOP_TYPES[t]) : Object.keys(SHOP_TYPES);
  const shopType = sp.tipo && SHOP_TYPES[sp.tipo] ? sp.tipo : "";
  // Si no eligió nada, todo parte de la ciudad donde está registrada la marca.
  const nothingChosen = !sp.buscar && !sp.lat && !sp.estado;
  const typed = (sp.buscar ?? (nothingChosen && findCity(orgCity) ? orgCity! : "")).trim();
  const found = typed ? findCity(typed) : null;
  const near = found ? { lat: found.lat, lng: found.lng, radiusKm: radiusOf(sp, 10) } : typed ? null : readNear(sp);
  const state = found
    ? found.state
    : near
    ? nearestState(near)
    : STATE_NAMES.includes(sp.estado ?? "")
    ? sp.estado!
    : orgState && STATE_NAMES.includes(orgState)
      ? orgState
      : "Ciudad de México";
  return {
    state,
    city: near ? "" : (sp.ciudad ?? ""),
    shopType,
    types: shopType ? [shopType] : fitTypes,
    fitTypes,
    reach: sp.con === "whatsapp" || sp.con === "correo" || sp.con === "todos" ? sp.con : "alguno",
    view: sp.ver === "contactados" || sp.ver === "todos" ? sp.ver : "pendientes",
    page: Math.max(1, Number(sp.p) || 1),
    near,
    searched: found?.name ?? null,
    unknownCity: typed && !found ? typed : null,
  };
}

/** Comercios del estado/ciudad con un tipo donde encaja el producto. */
export function areaWhere(f: Filters): Prisma.PlaceWhereInput {
  if (f.near) {
    // Cerca de la persona: no importa el estado (puede estar en la orilla de dos estados).
    const b = boundingBox(f.near, f.near.radiusKm);
    return {
      country: "MX",
      lat: { gte: b.minLat, lte: b.maxLat },
      lng: { gte: b.minLng, lte: b.maxLng },
      AND: [{ OR: f.types.map((t) => ({ types: { contains: t } })) }],
    };
  }
  return {
    country: "MX",
    state: f.state,
    ...(f.city ? { city: f.city } : {}),
    AND: [{ OR: f.types.map((t) => ({ types: { contains: t } })) }],
  };
}

export function listWhere(f: Filters, brandId: string): Prisma.PlaceWhereInput {
  const reach: Prisma.PlaceWhereInput =
    f.reach === "whatsapp"
      ? { phone: { not: null } }
      : f.reach === "correo"
        ? { email: { not: null } }
        : f.reach === "alguno"
          ? { OR: [{ phone: { not: null } }, { email: { not: null } }] }
          : {};
  const view: Prisma.PlaceWhereInput =
    f.view === "pendientes"
      ? { contacts: { none: { brandId } } }
      : f.view === "contactados"
        ? { contacts: { some: { brandId } } }
        : {};
  const area = areaWhere(f);
  return { ...area, AND: [...(area.AND as Prisma.PlaceWhereInput[]), reach, view] };
}

/** Los que pueden recibir correo automático: tienen correo y la marca nunca los ha contactado. */
export function emailableWhere(f: Filters, brandId: string): Prisma.PlaceWhereInput {
  const area = areaWhere(f);
  return { ...area, AND: [...(area.AND as Prisma.PlaceWhereInput[]), { email: { not: null } }, { contacts: { none: { brandId } } }] };
}

export function toQuery(f: Filters, productId: string | null, patch: Partial<Search> = {}): string {
  const next: Record<string, string | undefined> = {
    ...(f.searched
      ? { buscar: f.searched, radio: String(f.near!.radiusKm) }
      : f.near
        ? { lat: String(f.near.lat), lng: String(f.near.lng), radio: String(f.near.radiusKm) }
        : { estado: f.state, ciudad: f.city }),
    tipo: f.shopType,
    producto: productId ?? "",
    con: f.reach,
    ver: f.view,
    ...patch,
  };
  return `?${new URLSearchParams(Object.entries(next).filter((e): e is [string, string] => !!e[1]))}`;
}
