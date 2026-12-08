"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";

/** La prueba, solo si es de la marca o del negocio de quien la toca. */
async function ownTrial(trialId: string) {
  const user = await requireUser();
  const trial = await db.trialRequest.findFirst({
    where: { id: trialId, OR: [{ brandId: user.organizationId }, { shopId: user.organizationId }] },
  });
  return trial ? { trial, isBrand: trial.brandId === user.organizationId } : null;
}

function refresh() {
  revalidatePath("/panel");
  revalidatePath("/panel/desempeno");
}

function int(v: FormDataEntryValue | null, max = 100000): number | null {
  const n = Number(v);
  return Number.isInteger(n) && n >= 0 && n <= max ? n : null;
}

/** Piezas vendidas de la prueba. Lo reporta el negocio o la marca (si se lo dijeron por WhatsApp). */
export async function reportSales(form: FormData) {
  const found = await ownTrial(String(form.get("trialId")));
  const sold = int(form.get("soldUnits"));
  if (!found || sold == null || found.trial.status !== "RECEIVED") return;
  const cap = found.trial.sentUnits > 0 ? Math.min(sold, found.trial.sentUnits) : sold;
  await db.trialRequest.update({ where: { id: found.trial.id }, data: { soldUnits: cap, soldReportedAt: new Date() } });
  refresh();
}

/**
 * Recompra. Si la registra la marca, ya está entregada; si la pide el negocio, queda
 * pendiente hasta que la marca la marque como entregada.
 */
export async function addReorder(form: FormData) {
  const found = await ownTrial(String(form.get("trialId")));
  const units = int(form.get("units"));
  if (!found || !units || found.trial.status !== "RECEIVED") return;
  const note = String(form.get("note") ?? "").trim().slice(0, 300) || null;
  await db.reorder.create({
    data: {
      trialId: found.trial.id,
      units,
      note,
      status: found.isBrand ? "DELIVERED" : "REQUESTED",
      deliveredAt: found.isBrand ? new Date() : null,
    },
  });
  refresh();
}

/** La marca marca como entregada una recompra que pidió el negocio. */
export async function deliverReorder(form: FormData) {
  const reorder = await db.reorder.findUnique({ where: { id: String(form.get("id")) } });
  if (!reorder) return;
  const found = await ownTrial(reorder.trialId);
  if (!found?.isBrand || reorder.status !== "REQUESTED") return;
  await db.reorder.update({ where: { id: reorder.id }, data: { status: "DELIVERED", deliveredAt: new Date() } });
  refresh();
}
