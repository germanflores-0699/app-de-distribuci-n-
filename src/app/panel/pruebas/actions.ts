"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireBrand, requireUser } from "@/lib/auth";
import { STATE_NAMES, locate } from "@/lib/geo";
import { withdrawLabel } from "@/lib/shipping-labels";
import { canMove } from "@/lib/trials";
import { CARRIERS, MANUAL_STAGES, pointOf, type Stage } from "@/lib/tracking";

function refresh(code?: string) {
  revalidatePath("/panel/pruebas");
  revalidatePath("/panel/envios");
  revalidatePath("/panel");
  if (code) revalidatePath(`/rastreo/${code}`);
}

const text = (v: FormDataEntryValue | null, max = 120) => String(v ?? "").trim().slice(0, max);

/** Paquetería y guía del formulario (las dos son opcionales). */
function shippingData(form: FormData) {
  const carrier = text(form.get("carrier"), 20);
  const guia = text(form.get("trackingNumber"), 60).replace(/\s+/g, "");
  return {
    ...(CARRIERS[carrier] ? { carrier } : {}),
    ...(guia ? { trackingNumber: guia } : {}),
  };
}

/**
 * Mueve una solicitud de prueba al siguiente estado (aprobar, enviar, recibir o rechazar).
 * Cada paso deja una actualización en el rastreo del envío.
 */
export async function moveTrial(form: FormData) {
  const user = await requireBrand();
  const id = String(form.get("id"));
  const to = String(form.get("to"));
  const note = text(form.get("note"), 300);
  const trial = await db.trialRequest.findFirst({ where: { id, brandId: user.organizationId } });
  if (!trial || !canMove(trial.status, to)) return;
  // Con una guía comprada en Mu9 no se cambian la paquetería ni el número, y para rechazar primero se cancela.
  const label = await db.shippingLabel.findUnique({ where: { activeTrialId: id } });
  const bought = label && label.status !== "AWAITING";
  if (bought && (to === "REJECTED" || label.status !== "ACTIVE")) return;
  if (label && !bought) await withdrawLabel(id); // la marca lo manda por su cuenta: ya no se le cobra al comercio
  const brand = user.organization;
  const origin = pointOf(brand);
  const dest = locate(trial.city, trial.state);
  const event: { stage: Stage; city?: string | null; state?: string | null; lat?: number; lng?: number } | null =
    to === "APPROVED" ? { stage: "PREPARING", city: brand.city, state: brand.state, ...origin }
    : to === "SHIPPED" ? { stage: "SHIPPED", city: brand.city, state: brand.state, ...origin }
    : to === "RECEIVED" ? { stage: "DELIVERED", city: trial.city, state: trial.state, ...dest }
    : null;
  await db.trialRequest.update({
    where: { id },
    data: {
      status: to,
      ...(note ? { brandNote: note } : {}),
      ...(to === "SHIPPED" ? { shippedAt: new Date(), ...(bought ? {} : shippingData(form)) } : {}),
      ...(to === "RECEIVED" ? { receivedAt: new Date() } : {}),
      ...(event ? { events: { create: event } } : {}),
    },
  });
  refresh(trial.trackingCode);
}

/** Guarda la nota interna. */
export async function saveNote(form: FormData) {
  const user = await requireBrand();
  const id = String(form.get("id"));
  const note = text(form.get("note"), 300);
  await db.trialRequest.updateMany({ where: { id, brandId: user.organizationId }, data: { brandNote: note || null } });
  revalidatePath("/panel/pruebas");
}

/** Cambia la paquetería o la guía de un envío ya hecho. */
export async function saveTracking(form: FormData) {
  const user = await requireBrand();
  const trial = await db.trialRequest.findFirst({ where: { id: String(form.get("id")), brandId: user.organizationId } });
  if (!trial || (await db.shippingLabel.findUnique({ where: { activeTrialId: trial.id } }))) return;
  await db.trialRequest.update({ where: { id: trial.id }, data: shippingData(form) });
  refresh(trial.trackingCode);
}

/** La marca avisa dónde va el paquete ("En camino, Monterrey") o que salió a reparto. */
export async function addShipmentUpdate(form: FormData) {
  const user = await requireBrand();
  const trial = await db.trialRequest.findFirst({ where: { id: String(form.get("id")), brandId: user.organizationId } });
  const stage = String(form.get("stage")) as Stage;
  if (!trial || trial.status !== "SHIPPED" || !MANUAL_STAGES.includes(stage)) return;
  // En reparto = ya está en la ciudad del negocio.
  const state = stage === "OUT_FOR_DELIVERY" ? trial.state : text(form.get("state"), 40);
  const city = stage === "OUT_FOR_DELIVERY" ? trial.city : text(form.get("city"), 60);
  const known = STATE_NAMES.includes(state);
  await db.shipmentEvent.create({
    data: {
      trialId: trial.id,
      stage,
      city: city || null,
      state: known ? state : null,
      ...(known ? locate(city, state) : {}),
      note: text(form.get("note"), 200) || null,
    },
  });
  refresh(trial.trackingCode);
}

/** El negocio confirma que ya le llegó la prueba. */
export async function confirmReceived(form: FormData) {
  const user = await requireUser();
  const trial = await db.trialRequest.findFirst({ where: { id: String(form.get("id")), shopId: user.organizationId } });
  if (!trial || !canMove(trial.status, "RECEIVED")) return;
  await db.trialRequest.update({
    where: { id: trial.id },
    data: {
      status: "RECEIVED",
      receivedAt: new Date(),
      events: { create: { stage: "DELIVERED", city: trial.city, state: trial.state, ...locate(trial.city, trial.state), note: "El negocio confirmó que lo recibió" } },
    },
  });
  refresh(trial.trackingCode);
  revalidatePath("/panel/desempeno");
}
