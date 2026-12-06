import type { Prisma } from "@prisma/client";
import { TRIAL_STATUS } from "@/lib/trials";

export type TrialFilters = { estatus?: string; estado?: string };

/** Filtros de la lista de solicitudes; los comparte la página y la descarga en CSV. */
export function trialWhere(brandId: string, f: TrialFilters): Prisma.TrialRequestWhereInput {
  return {
    brandId,
    ...(f.estatus && TRIAL_STATUS[f.estatus] ? { status: f.estatus } : {}),
    ...(f.estado ? { state: f.estado } : {}),
  };
}
