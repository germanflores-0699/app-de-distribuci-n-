"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireBrand } from "@/lib/auth";
import { whatsappLink } from "@/lib/trials";
import { instagramUser } from "@/lib/trial-notify";
import { LINK_DESCRIPTION_MAX, LINK_IMAGE_MAX_BYTES, LINK_TITLE_MAX } from "@/lib/link-preview";

const schema = z.object({
  brandName: z.string().trim().min(2, "Escribe el nombre de tu marca.").max(60, "El nombre es muy largo (máximo 60 letras)."),
  title: z.string().trim().max(LINK_TITLE_MAX, `El título es muy largo (máximo ${LINK_TITLE_MAX} letras).`).default(""),
  description: z.string().trim().max(LINK_DESCRIPTION_MAX, `La descripción es muy larga (máximo ${LINK_DESCRIPTION_MAX} letras).`).default(""),
  removeImage: z.literal("1").optional(),
  offerTitle: z.string().trim().max(80, "El título de tu propuesta es muy largo (máximo 80 letras).").optional(),
  offerDetails: z.string().trim().max(1500, "La explicación es muy larga (máximo 1,500 letras).").optional(),
  notifyEmail: z.union([z.literal(""), z.string().trim().email("Revisa el correo para avisos.")]).default(""),
  notifyWhatsApp: z.string().trim().max(20).default(""),
  notifyInstagram: z.string().trim().max(80).default(""),
});

export type LinkState = { ok?: string; error?: string } | null;

/** Guarda cómo se ve el link de registro de la marca al compartirlo. */
export async function saveLink(_: LinkState, form: FormData): Promise<LinkState> {
  const user = await requireBrand();
  const orgId = user.organizationId;
  const parsed = schema.safeParse({
    brandName: form.get("brandName") ?? "",
    title: form.get("title") ?? "",
    description: form.get("description") ?? "",
    removeImage: form.get("removeImage") || undefined,
    offerTitle: form.has("offerTitle") ? form.get("offerTitle") : undefined,
    offerDetails: form.has("offerDetails") ? form.get("offerDetails") : undefined,
    notifyEmail: form.get("notifyEmail") ?? "",
    notifyWhatsApp: form.get("notifyWhatsApp") ?? "",
    notifyInstagram: form.get("notifyInstagram") ?? "",
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;

  let image: { image: Buffer | null; imageType: string | null } | undefined;
  const file = form.get("image");
  if (file instanceof File && file.size > 0) {
    if (file.type !== "image/jpeg" && file.type !== "image/png") return { error: "La imagen debe ser JPG o PNG." };
    if (file.size > LINK_IMAGE_MAX_BYTES) return { error: "La imagen pesa demasiado (máximo 1 MB)." };
    image = { image: Buffer.from(await file.arrayBuffer()), imageType: file.type };
  } else if (d.removeImage) {
    image = { image: null, imageType: null };
  }

  const waDigits = d.notifyWhatsApp.replace(/\D/g, "");
  if (waDigits && whatsappLink(waDigits, "") === null) return { error: "El WhatsApp para avisos debe tener 10 dígitos (puede llevar 52 adelante)." };
  const ig = d.notifyInstagram ? instagramUser(d.notifyInstagram) : null;
  if (d.notifyInstagram && !ig) return { error: "Escribe tu usuario de Instagram, por ejemplo @lyto.mx" };
  if (d.offerTitle !== undefined && d.offerTitle.length < 3) return { error: "Ponle un título a tu propuesta." };

  const card = {
    title: d.title,
    description: d.description,
    notifyEmail: d.notifyEmail || null,
    notifyWhatsApp: waDigits || null,
    notifyInstagram: ig,
    ...(form.get("askSent") ? { askFiscal: form.get("askFiscal") === "on", askPhotos: form.get("askPhotos") === "on" } : {}),
    ...(image ?? {}),
  };
  const offer = await db.trialOffer.findUnique({ where: { organizationId: orgId }, select: { id: true } });
  await db.$transaction([
    db.organization.update({ where: { id: orgId }, data: { name: d.brandName } }),
    db.shareCard.upsert({ where: { organizationId: orgId }, update: card, create: { organizationId: orgId, ...card } }),
    ...(offer && d.offerTitle !== undefined
      ? [db.trialOffer.update({ where: { id: offer.id }, data: { title: d.offerTitle, details: d.offerDetails ?? "" } })]
      : []),
  ]);
  revalidatePath("/", "layout");
  return { ok: "Listo. Así se verá tu link la próxima vez que lo compartas." };
}
