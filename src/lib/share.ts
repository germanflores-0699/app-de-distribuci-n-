import { headers } from "next/headers";
import { db } from "@/lib/db";
import type { StepsState } from "@/components/NextSteps";

export async function baseUrl(): Promise<string> {
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
}

/** Datos para la guía de siguientes pasos de una marca. */
export async function stepsState(org: { id: string; name: string }): Promise<StepsState> {
  const [offer, product, invite, shopsInvited] = await Promise.all([
    db.trialOffer.findUnique({ where: { organizationId: org.id }, select: { id: true } }),
    db.product.findFirst({ where: { organizationId: org.id }, orderBy: { createdAt: "desc" }, select: { id: true } }),
    db.inviteLink.findFirst({ where: { organizationId: org.id, kind: "SHOP" } }),
    db.organization.count({ where: { invitedById: org.id } }),
  ]);
  return {
    brandName: org.name,
    hasOffer: !!offer,
    firstProductId: product?.id ?? null,
    shareLink: invite ? `${await baseUrl()}/registro/${invite.token}` : null,
    shopsInvited,
  };
}
