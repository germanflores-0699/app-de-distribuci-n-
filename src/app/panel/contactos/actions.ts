"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { baseUrl } from "@/lib/share";
import { requireBrand, requireUser } from "@/lib/auth";
import { contactMessage } from "@/lib/contacts";

/** La marca pica "Contactar": se guarda la solicitud. No sale nada fuera de la app. */
export async function contactPlace(productId: string | null, placeId: string): Promise<void> {
  const user = await requireBrand();
  const org = user.organization;
  const [place, product, invite] = await Promise.all([
    db.place.findUnique({ where: { id: placeId } }),
    productId ? db.product.findFirst({ where: { id: productId, organizationId: org.id } }) : null,
    db.inviteLink.findFirst({ where: { organizationId: org.id, kind: "SHOP" } }),
  ]);
  if (!place) return;
  const link = invite ? `${await baseUrl()}/registro/${invite.token}` : null;
  const contact = await db.contactRequest.upsert({
    where: { brandId_placeId: { brandId: org.id, placeId } },
    update: {},
    create: {
      brandId: org.id,
      placeId,
      productId: product?.id ?? null,
      message: contactMessage(org.name, product?.name ?? null, place.name, link),
    },
    include: { events: { where: { kind: "IN_APP" }, take: 1 } },
  });
  if (contact.events.length === 0) {
    await db.contactEvent.create({ data: { contactId: contact.id, kind: "IN_APP", channel: "app", message: contact.message } });
  }
  if (productId) revalidatePath(`/panel/productos/${productId}`);
  revalidatePath("/panel/contactos");
}

/** El comercio responde desde su panel. */
export async function answerContact(id: string, interested: boolean): Promise<void> {
  const user = await requireUser();
  const org = user.organization;
  if (org.kind !== "SHOP" || !org.placeId) return;
  const status = interested ? "INTERESTED" : "DECLINED";
  const { count } = await db.contactRequest.updateMany({
    where: { id, placeId: org.placeId },
    data: { status, answeredAt: new Date() },
  });
  if (count > 0) await db.contactEvent.create({ data: { contactId: id, kind: "STATUS", status, by: "SHOP" } });
  revalidatePath("/panel");
}
