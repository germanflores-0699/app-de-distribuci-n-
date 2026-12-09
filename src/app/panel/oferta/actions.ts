"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireBrand } from "@/lib/auth";
import { STATE_NAMES } from "@/lib/geo";

const units = z.coerce.number().int().min(0).max(10000);

const schema = z.object({
  title: z.string().trim().min(3, "Ponle un título a tu oferta."),
  details: z.string().trim().max(1500).default(""),
  unit: z.enum(["PIECE", "PACK"]),
  packSize: z.preprocess((v) => (v === "" || v == null ? undefined : v), z.coerce.number().int().min(2, "Un paquete trae al menos 2 piezas.").max(1000).optional()),
  freeUnits: units,
  consignmentUnits: units,
  active: z.literal("on").optional(),
  coverage: z.enum(["NATIONAL", "STATES"]),
});

export async function saveOffer(_: string | null, form: FormData): Promise<string | null> {
  const user = await requireBrand();
  const parsed = schema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return parsed.error.issues[0].message;
  const d = parsed.data;
  const states = form.getAll("states").map(String).filter((s) => STATE_NAMES.includes(s));
  if (d.freeUnits + d.consignmentUnits === 0) return "La prueba necesita al menos una pieza o paquete.";
  if (d.coverage === "STATES" && states.length === 0) return "Elige al menos un estado al que envías.";

  const offer = {
    title: d.title,
    details: d.details,
    unit: d.unit,
    packSize: d.unit === "PACK" ? (d.packSize ?? null) : null,
    freeUnits: d.freeUnits,
    consignmentUnits: d.consignmentUnits,
    active: d.active === "on",
  };
  await db.$transaction([
    db.trialOffer.upsert({
      where: { organizationId: user.organizationId },
      update: offer,
      create: { ...offer, organizationId: user.organizationId },
    }),
    db.organization.update({
      where: { id: user.organizationId },
      data: { shipsNationwide: d.coverage === "NATIONAL", shipStates: d.coverage === "STATES" ? states.join(",") : "" },
    }),
  ]);
  revalidatePath("/panel");
  revalidatePath("/panel/oferta");
  redirect("/panel/oferta?listo=1");
}
