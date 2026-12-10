"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { baseUrl } from "@/lib/share";
import { requireBrand } from "@/lib/auth";
import { sendMail, transportFor } from "@/lib/mailer";
import { MAX_BATCH, addChannel, draftEmail } from "@/lib/outreach";
import { offerSummary } from "@/lib/trials";


const PAUSE_MS = 1200; // pausa entre correos para no parecer envío masivo

/**
 * Manda el lote que la marca aprobó. Solo a comercios con correo que la marca no ha
 * contactado (así nadie recibe dos veces ni quien pidió la baja), respetando el límite diario.
 */
export async function sendApprovedBatch(_: string | null, form: FormData): Promise<string | null> {
  const user = await requireBrand();
  const org = user.organization;
  const ids = form.getAll("placeId").map(String).slice(0, MAX_BATCH);
  const productId = String(form.get("productId") ?? "") || null;
  if (form.get("aprobado") !== "si") return "Marca la casilla para aprobar el envío.";
  if (ids.length === 0) return "Elige al menos un comercio.";

  const account = await db.emailAccount.findUnique({ where: { organizationId: org.id } });
  if (!account?.verifiedAt) return "Primero conecta tu correo.";
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const sentToday = await db.outboundEmail.count({ where: { brandId: org.id, status: "SENT", createdAt: { gte: startOfDay } } });
  const left = Math.max(0, account.dailyLimit - sentToday);
  if (left === 0) return `Ya mandaste ${account.dailyLimit} hoy, tu límite diario. Sigue mañana.`;

  const [places, product, offer, invite] = await Promise.all([
    db.place.findMany({ where: { id: { in: ids }, email: { not: null }, contacts: { none: { brandId: org.id } } } }),
    productId ? db.product.findFirst({ where: { id: productId, organizationId: org.id } }) : null,
    db.trialOffer.findUnique({ where: { organizationId: org.id } }),
    db.inviteLink.findFirst({ where: { organizationId: org.id, kind: "SHOP" } }),
  ]);
  const origin = await baseUrl();
  const link = invite ? `${origin}/registro/${invite.token}` : null;
  const offerText = offer?.active ? offerSummary(offer) || null : null;

  const transport = transportFor(account);
  let sent = 0;
  let failed = 0;
  for (const place of places.slice(0, left)) {
    const token = randomBytes(18).toString("base64url");
    const unsubscribeUrl = `${origin}/baja/${token}`;
    const mail = draftEmail({
      brand: org.name,
      sender: account.fromName,
      product: product?.name ?? null,
      place: place.name,
      city: place.city,
      offer: offerText,
      link,
      unsubscribeUrl,
    });
    let error: string | null = null;
    try {
      await sendMail(transport, account, { to: place.email!, subject: mail.subject, text: mail.body, unsubscribeUrl });
      sent++;
    } catch (e) {
      error = (e instanceof Error ? e.message : "Error").slice(0, 300);
      failed++;
    }
    await db.outboundEmail.create({
      data: { brandId: org.id, placeId: place.id, to: place.email!, subject: mail.subject, body: mail.body, status: error ? "FAILED" : "SENT", error, unsubscribeToken: token },
    });
    // El historial del comercio: si no salió y aún no hay contacto, el fallo se ve en "Correos que no salieron"
    // y el comercio sigue disponible para otro intento.
    const existing = await db.contactRequest.findUnique({ where: { brandId_placeId: { brandId: org.id, placeId: place.id } } });
    if (!error) {
      const contact = existing
        ? await db.contactRequest.update({ where: { id: existing.id }, data: { channels: addChannel(existing.channels, "email"), lastContactAt: new Date() } })
        : await db.contactRequest.create({ data: { brandId: org.id, placeId: place.id, productId: product?.id ?? null, message: mail.body, channels: "email", lastContactAt: new Date() } });
      await db.contactEvent.create({ data: { contactId: contact.id, kind: "SENT", channel: "email", by: "SYSTEM", subject: mail.subject, message: mail.body } });
      await db.usageEvent.create({ data: { organizationId: org.id, kind: "message_sent" } });
    } else if (existing) {
      await db.contactEvent.create({ data: { contactId: existing.id, kind: "FAILED", channel: "email", by: "SYSTEM", subject: mail.subject, message: mail.body, error } });
    }
    if (failed >= 3 && sent === 0) break; // algo anda mal con la cuenta; no seguir intentando
    await new Promise((r) => setTimeout(r, PAUSE_MS));
  }
  transport.close();
  revalidatePath("/panel/prospectos");
  revalidatePath("/panel/contactos");
  const skipped = ids.length - places.length;
  return [
    `Enviados: ${sent}.`,
    failed ? `No salieron: ${failed} (revisa tu correo conectado).` : "",
    skipped ? `${skipped} ya estaban contactados o sin correo.` : "",
    places.length > left ? `Quedaron ${places.length - left} para mañana por tu límite diario.` : "",
  ].filter(Boolean).join(" ");
}
