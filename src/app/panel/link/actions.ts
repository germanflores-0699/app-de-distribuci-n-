"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireBrand } from "@/lib/auth";
import { LINK_DESCRIPTION_MAX, LINK_IMAGE_MAX_BYTES, LINK_TITLE_MAX } from "@/lib/link-preview";

const schema = z.object({
  brandName: z.string().trim().min(2, "Escribe el nombre de tu marca.").max(60, "El nombre es muy largo (máximo 60 letras)."),
  title: z.string().trim().max(LINK_TITLE_MAX, `El título es muy largo (máximo ${LINK_TITLE_MAX} letras).`).default(""),
  description: z.string().trim().max(LINK_DESCRIPTION_MAX, `La descripción es muy larga (máximo ${LINK_DESCRIPTION_MAX} letras).`).default(""),
  removeImage: z.literal("1").optional(),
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

  const card = { title: d.title, description: d.description, ...(image ?? {}) };
  await db.$transaction([
    db.organization.update({ where: { id: orgId }, data: { name: d.brandName } }),
    db.shareCard.upsert({ where: { organizationId: orgId }, update: card, create: { organizationId: orgId, ...card } }),
  ]);
  revalidatePath("/", "layout");
  return { ok: "Listo. Así se verá tu link la próxima vez que lo compartas." };
}
