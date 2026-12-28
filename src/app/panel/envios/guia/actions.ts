"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireBrand } from "@/lib/auth";
import { isAdmin } from "@/lib/admin";
import { enviaLive } from "@/lib/envia";
import { PARCEL_FIELDS, PLACE_FIELDS, buildShipment, parseShipment } from "@/lib/shipping";
import { cancelLabel, labelsAvailable, quoteAll, refreshLabels, withdrawLabel } from "@/lib/shipping-labels";

export type PackageState = { values: Record<string, string>; error: string | null };

function refresh(code: string) {
  revalidatePath("/panel");
  revalidatePath("/panel/pruebas");
  revalidatePath("/panel/envios");
  revalidatePath(`/rastreo/${code}`);
  revalidatePath(`/envio/${code}`);
}

/** La marca deja listo el paquete y desde ese momento el comercio puede elegir paquetería y pagar. */
export async function preparePackage(trialId: string, _prev: PackageState, form: FormData): Promise<PackageState> {
  const user = await requireBrand();
  const brand = user.organization;
  const keys = [...PLACE_FIELDS.flatMap((k) => [`o_${k}`, `d_${k}`]), ...PARCEL_FIELDS.map((k) => `p_${k}`)];
  const values = Object.fromEntries(keys.map((k) => [k, String(form.get(k) ?? "").slice(0, 120)]));
  const trial = await db.trialRequest.findFirst({ where: { id: trialId, brandId: brand.id }, include: { shop: { select: { name: true } } } });
  if (!trial || trial.status !== "APPROVED") return { values, error: "Esta prueba ya no está por enviar." };
  if (!labelsAvailable(isAdmin(user.email))) return { values, error: "Los envíos desde Mu9 se activan muy pronto." };
  const data = parseShipment(form);
  if (!data.ok) return { values, error: data.error };
  // Cotiza de una vez: así un dato malo se corrige aquí y no le falla al comercio.
  const { quotes, error } = await quoteAll(buildShipment(data, { name: brand.name, email: user.email }, { name: trial.shop.name, email: trial.email }));
  if (error) return { values, error: `Ninguna paquetería dio precio: ${error} Revisa las direcciones y el paquete.` };
  try {
    await db.shippingLabel.create({
      data: { trialId, brandId: brand.id, activeTrialId: trialId, live: enviaLive(), origin: data.origin, destination: data.destination, parcel: data.parcel, quotes, quotedAt: new Date() },
    });
  } catch (e) {
    if ((e as { code?: string }).code !== "P2002") throw e;
    // Doble clic: el paquete ya quedó listo.
  }
  refresh(trial.trackingCode);
  redirect(`/panel/envios/guia/${trialId}`);
}

/** Cambiar el paquete mientras el comercio no ha pagado. */
export async function editPackage(form: FormData) {
  const user = await requireBrand();
  const trial = await db.trialRequest.findFirst({ where: { id: String(form.get("id")), brandId: user.organizationId } });
  if (!trial) return;
  await withdrawLabel(trial.id);
  refresh(trial.trackingCode);
  revalidatePath(`/panel/envios/guia/${trial.id}`);
}

export async function cancelTrialLabel(form: FormData) {
  const user = await requireBrand();
  const label = await db.shippingLabel.findFirst({ where: { id: String(form.get("id")), brandId: user.organizationId }, include: { trial: true } });
  if (!label) return;
  const error = await cancelLabel(label.id, user.organizationId);
  refresh(label.trial.trackingCode);
  redirect(`/panel/envios/guia/${label.trialId}?${error ? `aviso=${encodeURIComponent(error)}` : "cancelada=1"}`);
}

/** Pregunta en este momento a la paquetería dónde va. */
export async function refreshTrialLabel(form: FormData) {
  const user = await requireBrand();
  const trial = await db.trialRequest.findFirst({ where: { id: String(form.get("id")), brandId: user.organizationId } });
  if (!trial) return;
  // Un minuto entre preguntas, para no saturar a Envia con clics seguidos.
  const recent = await db.shippingLabel.findFirst({ where: { activeTrialId: trial.id, syncedAt: { gt: new Date(Date.now() - 60_000) } } });
  if (!recent) await refreshLabels({ trialId: trial.id }, true);
  refresh(trial.trackingCode);
  revalidatePath(`/panel/envios/guia/${trial.id}`);
}
