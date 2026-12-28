"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin";
import { failAndReopen, refundLabel } from "@/lib/shipping-labels";

const STUCK_MS = 5 * 60_000;

/**
 * Resuelve una guía que la paquetería no confirmó, después de buscarla en Envia.com:
 * con número de guía = sí se compró; "no se compró" = se le regresa el dinero al comercio y puede elegir otra vez.
 */
export async function resolveLabel(form: FormData) {
  await requireAdmin("/admin/guias");
  const guia = String(form.get("trackingNumber") ?? "").replace(/\s+/g, "").slice(0, 60);
  const label = await db.shippingLabel.findUnique({ where: { id: String(form.get("id")) } });
  if (!label) return;
  const stuck = { id: label.id, OR: [{ status: "UNKNOWN" }, { status: "BUYING", createdAt: { lt: new Date(Date.now() - STUCK_MS) } }] };
  if (form.get("to") === "bought") {
    if (!guia) return;
    const { count } = await db.shippingLabel.updateMany({ where: stuck, data: { status: "ACTIVE", trackingNumber: guia, costMxn: label.quotedMxn, error: null } });
    if (count) await db.trialRequest.update({ where: { id: label.trialId }, data: { carrier: label.carrier, trackingNumber: guia } });
  } else {
    if (await db.shippingLabel.findFirst({ where: stuck })) await failAndReopen(label.id, "No se compró (revisado en Envia.com)");
  }
  revalidatePath("/admin/guias");
}

/** Regresa el pago de un envío cancelado o que no se compró, cuando la devolución quedó pendiente. */
export async function refundShop(form: FormData) {
  await requireAdmin("/admin/guias");
  const label = await db.shippingLabel.findUnique({ where: { id: String(form.get("id")) } });
  if (label && ["CANCELED", "FAILED"].includes(label.status)) await refundLabel(label.id);
  revalidatePath("/admin/guias");
}
