import type { Prisma } from "@prisma/client";
import { STATE_NAMES } from "@/lib/geo";
import { SHOP_TYPES } from "@/lib/shop-types";
import { splitList } from "@/lib/text";

export type Search = { estado?: string; ciudad?: string; tipo?: string; producto?: string; con?: string; ver?: string; p?: string };

export type Filters = {
  state: string;
  city: string;
  shopType: string;
  types: string[];
  fitTypes: string[];
  reach: "alguno" | "whatsapp" | "correo" | "todos";
  view: "pendientes" | "contactados" | "todos";
  page: number;
};

/** Lee los filtros de la URL, con valores por omisión que tengan sentido para la marca. */
export function readFilters(
  sp: Search,
  orgState: string | null,
  product: { category: { shopTypes: string } | null } | null,
): Filters {
  const fitTypes = product?.category ? splitList(product.category.shopTypes).filter((t) => SHOP_TYPES[t]) : Object.keys(SHOP_TYPES);
  const shopType = sp.tipo && SHOP_TYPES[sp.tipo] ? sp.tipo : "";
  const state = STATE_NAMES.includes(sp.estado ?? "")
    ? sp.estado!
    : orgState && STATE_NAMES.includes(orgState)
      ? orgState
      : "Ciudad de México";
  return {
    state,
    city: sp.ciudad ?? "",
    shopType,
    types: shopType ? [shopType] : fitTypes,
    fitTypes,
    reach: sp.con === "whatsapp" || sp.con === "correo" || sp.con === "todos" ? sp.con : "alguno",
    view: sp.ver === "contactados" || sp.ver === "todos" ? sp.ver : "pendientes",
    page: Math.max(1, Number(sp.p) || 1),
  };
}

/** Comercios del estado/ciudad con un tipo donde encaja el producto. */
export function areaWhere(f: Filters): Prisma.PlaceWhereInput {
  return {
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
    estado: f.state,
    ciudad: f.city,
    tipo: f.shopType,
    producto: productId ?? "",
    con: f.reach,
    ver: f.view,
    ...patch,
  };
  return `?${new URLSearchParams(Object.entries(next).filter((e): e is [string, string] => !!e[1]))}`;
}
