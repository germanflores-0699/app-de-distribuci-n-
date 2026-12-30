import { db } from "@/lib/db";
import { offerSummary } from "@/lib/trials";
import { linkPreview } from "@/lib/link-preview";
import { linkImageVersion } from "@/lib/link-version";

// Cambia cuando cambia el diseño de la imagen, para que WhatsApp no muestre la anterior.
const IMAGE_DESIGN = "d2";

/** Todo lo que hace falta para el título, la descripción y la imagen del link de registro. */
export async function loadLinkData(token: string) {
  const invite = await db.inviteLink.findUnique({
    where: { token },
    include: {
      organization: {
        include: {
          trialOffer: true,
          shareCard: { select: { title: true, description: true, imageType: true, updatedAt: true } },
          products: {
            where: { published: true, imageUpdatedAt: { not: null } },
            orderBy: { createdAt: "asc" },
            take: 1,
            select: { id: true, imageUpdatedAt: true },
          },
        },
      },
    },
  });
  if (!invite) return null;
  const brand = invite.organization;
  if (!brand) return { invite, brand: null } as const;
  const offer = brand.trialOffer?.active ? offerSummary(brand.trialOffer) : "";
  const preview = linkPreview(brand, offer, brand.shareCard);
  const version = linkImageVersion([
    IMAGE_DESIGN, brand.name, preview.title, offer, brand.shareCard?.updatedAt, brand.products[0]?.imageUpdatedAt,
  ]);
  return { invite, brand, offer, preview, version, productId: brand.products[0]?.id ?? null } as const;
}
