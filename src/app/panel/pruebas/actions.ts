"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireBrand } from "@/lib/auth";
import { canMove } from "@/lib/trials";

/** Mueve una solicitud de prueba al siguiente estado (aprobar, enviar, recibir o rechazar). */
export async function moveTrial(form: FormData) {
  const user = await requireBrand();
  const id = String(form.get("id"));
  const to = String(form.get("to"));
  const note = String(form.get("note") ?? "").trim().slice(0, 300);
  const trial = await db.trialRequest.findFirst({ where: { id, brandId: user.organizationId } });
  if (!trial || !canMove(trial.status, to)) return;
  await db.trialRequest.update({
    where: { id },
    data: {
      status: to,
      ...(note ? { brandNote: note } : {}),
      ...(to === "SHIPPED" ? { shippedAt: new Date() } : {}),
      ...(to === "RECEIVED" ? { receivedAt: new Date() } : {}),
    },
  });
  revalidatePath("/panel/pruebas");
  revalidatePath("/panel");
}

/** Guarda la nota interna (por ejemplo, la guía de paquetería). */
export async function saveNote(form: FormData) {
  const user = await requireBrand();
  const id = String(form.get("id"));
  const note = String(form.get("note") ?? "").trim().slice(0, 300);
  await db.trialRequest.updateMany({ where: { id, brandId: user.organizationId }, data: { brandNote: note || null } });
  revalidatePath("/panel/pruebas");
}
