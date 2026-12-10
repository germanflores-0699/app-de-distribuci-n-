import { headers } from "next/headers";
import { db } from "@/lib/db";
import type { StepsState } from "@/components/NextSteps";

/**
 * Dirección pública de Mu9 para los links que salen de la app (registro, baja de correos).
 * En Vercel siempre es la dirección de producción (mu9-mu.vercel.app; cambiar a mu9.mx con
 * PUBLIC_SITE_URL cuando el dominio ya abra), aunque se esté viendo una vista previa: las vistas
 * previas están protegidas y un comercio no podría abrirlas. En local, la del navegador.
 */
export async function baseUrl(): Promise<string> {
  if (process.env.PUBLIC_SITE_URL) return process.env.PUBLIC_SITE_URL.replace(/\/$/, "");
  if (process.env.VERCEL) return "https://mu9-mu.vercel.app";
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
