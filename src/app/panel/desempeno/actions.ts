"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { commissionPctFor, parsePrice, saleOf } from "@/lib/commission";
import { billPendingCommissionsQuietly } from "@/lib/billing";

/** La prueba, solo si es de la marca o del negocio de quien la toca. */
async function ownTrial(trialId: string) {
  const user = await requireUser();
  const trial = await db.trialRequest.findFirst({
    where: { id: trialId, OR: [{ brandId: user.organizationId }, { shopId: user.organizationId }] },
    include: { brand: true },
  });
  return trial ? { trial, isBrand: trial.brandId === user.organizationId } : null;
}

function refresh() {
  revalidatePath("/panel");
  revalidatePath("/panel/desempeno");
  revalidatePath("/panel/cobros");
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
 * Recompra. Si la registra la marca, ya está entregada y pone el precio por pieza; si la pide
 * el negocio, queda pendiente hasta que la marca la entregue. Al entregarse se fija la venta y
 * la comisión de Mu9 (la prueba gratis no paga comisión, solo las recompras).
 */
export async function addReorder(form: FormData) {
  const found = await ownTrial(String(form.get("trialId")));
  const units = int(form.get("units"));
  if (!found || !units || found.trial.status !== "RECEIVED") return;
  const note = String(form.get("note") ?? "").trim().slice(0, 300) || null;
  const price = parsePrice(form.get("unitPrice"));
  if (found.isBrand && !price) return;
  await db.reorder.create({
    data: {
      trialId: found.trial.id,
      units,
      note,
      ...(found.isBrand
        ? { status: "DELIVERED", deliveredAt: new Date(), ...saleOf(units, price!, commissionPctFor(found.trial.brand)) }
        : { status: "REQUESTED" }),
    },
  });
  if (found.isBrand) await billPendingCommissionsQuietly(found.trial.brandId);
  refresh();
}

/** La marca entrega una recompra que pidió el negocio y pone el precio por pieza. */
export async function deliverReorder(form: FormData) {
  const reorder = await db.reorder.findUnique({ where: { id: String(form.get("id")) } });
  if (!reorder) return;
  const found = await ownTrial(reorder.trialId);
  const price = parsePrice(form.get("unitPrice"));
  if (!found?.isBrand || reorder.status !== "REQUESTED" || !price) return;
  await db.reorder.update({
    where: { id: reorder.id },
    data: { status: "DELIVERED", deliveredAt: new Date(), ...saleOf(reorder.units, price, commissionPctFor(found.trial.brand)) },
  });
  await billPendingCommissionsQuietly(found.trial.brandId);
  refresh();
}
