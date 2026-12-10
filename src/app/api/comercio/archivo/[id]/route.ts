import { db } from "@/lib/db";
import { currentUser } from "@/lib/session";

/**
 * Sirve la constancia fiscal o una foto de un comercio. Solo la ven el propio comercio y las
 * marcas a las que les pidió prueba o con cuyo link se registró.
 */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await currentUser();
  if (!user) return new Response("Entra a tu cuenta", { status: 401 });
  const file = await db.businessFile.findUnique({ where: { id }, include: { organization: { select: { id: true, invitedById: true } } } });
  if (!file) return new Response("No existe", { status: 404 });
  const me = user.organizationId;
  const shop = file.organization;
  const allowed =
    shop.id === me ||
    shop.invitedById === me ||
    (await db.trialRequest.count({ where: { shopId: shop.id, brandId: me } })) > 0;
  if (!allowed) return new Response("No tienes acceso", { status: 403 });
  const ext = file.type === "application/pdf" ? "pdf" : file.type.split("/")[1];
  return new Response(new Uint8Array(file.data), {
    headers: {
      "Content-Type": file.type,
      "Content-Disposition": `inline; filename="${file.kind.toLowerCase()}.${ext}"`,
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
