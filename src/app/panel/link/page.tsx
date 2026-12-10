import { randomBytes } from "node:crypto";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireBrand } from "@/lib/auth";
import { baseUrl } from "@/lib/share";
import { loadLinkData } from "@/lib/link-data";
import { defaultLinkDescription } from "@/lib/link-preview";
import { LinkForm } from "./link-form";

export const metadata = { title: "Diseña tu link" };

export default async function LinkDesignPage() {
  const user = await requireBrand();
  const org = user.organization;
  let invite = await db.inviteLink.findFirst({ where: { organizationId: org.id, kind: "SHOP" } });
  if (!invite) {
    invite = await db.inviteLink.create({ data: { token: randomBytes(6).toString("hex"), kind: "SHOP", organizationId: org.id } });
  }
  const [data, card, base] = await Promise.all([
    loadLinkData(invite.token),
    db.shareCard.findUnique({ where: { organizationId: org.id }, select: { title: true, description: true, imageType: true } }),
    baseUrl(),
  ]);
  const shareLink = `${base}/registro/${invite.token}`;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <Link href="/panel" className="text-sm text-muted hover:text-ink">← Tu panel</Link>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight">Diseña tu link</h1>
        <p className="text-muted">
          Esto es lo que ven los negocios cuando les mandas tu link por WhatsApp, Facebook o correo:
          la imagen, el título y la descripción. Lo que dejes vacío lo llena Mu9 por ti.
        </p>
      </div>
      <LinkForm
        brandName={org.name}
        title={card?.title ?? ""}
        description={card?.description ?? ""}
        hasCustomImage={!!card?.imageType}
        generatedImageUrl={`/registro/${invite.token}/imagen?v=${data?.brand ? data.version : "0"}`}
        defaultDescription={defaultLinkDescription(org, data?.brand ? data.offer : "")}
        shareLink={shareLink}
        domain={new URL(base).host}
      />
    </div>
  );
}
