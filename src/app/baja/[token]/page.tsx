import { db } from "@/lib/db";

export const metadata = { title: "Darse de baja · Mu9", robots: { index: false } };

/** Link de "no quiero más correos" que va en cada correo automático. Se respeta al momento. */
export default async function Unsubscribe({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const email = await db.outboundEmail.findUnique({ where: { unsubscribeToken: token }, include: { brand: true } });
  if (email) {
    const before = await db.contactRequest.findUnique({ where: { brandId_placeId: { brandId: email.brandId, placeId: email.placeId } }, select: { status: true } });
    const contact = await db.contactRequest.upsert({
      where: { brandId_placeId: { brandId: email.brandId, placeId: email.placeId } },
      update: { status: "OPTED_OUT", answeredAt: new Date() },
      create: { brandId: email.brandId, placeId: email.placeId, message: email.body, status: "OPTED_OUT", channels: "email", answeredAt: new Date() },
    });
    if (before?.status !== "OPTED_OUT") {
      await db.contactEvent.create({ data: { contactId: contact.id, kind: "STATUS", status: "OPTED_OUT", by: "SYSTEM" } });
    }
  }
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <div className="card space-y-3">
        <h1 className="text-2xl font-extrabold">{email ? "Listo, no te volveremos a escribir" : "Link no válido"}</h1>
        <p className="text-muted">
          {email
            ? `${email.brand.name} ya no te mandará más correos desde Mu9. Perdón por la molestia.`
            : "Este link no existe o ya expiró. Si quieres que no te escribamos, responde el correo con la palabra NO."}
        </p>
      </div>
    </div>
  );
}
