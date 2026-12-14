import { db, logEvent } from "@/lib/db";
import { isAdmin } from "@/lib/admin";
import { currentUser } from "@/lib/session";

/** Constancia fiscal o foto de un comercio, para el dueño. Cada vez que se abre queda en la bitácora. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  if (!user || !isAdmin(user.email)) return new Response("No existe", { status: 404 });
  const { id } = await params;
  const file = await db.businessFile.findUnique({ where: { id } });
  if (!file) return new Response("No existe", { status: 404 });
  await logEvent({ action: "VIEW", entity: "BusinessFile", entityId: file.id, orgId: file.organizationId, summary: `Abrió ${file.kind === "CSF" ? "la constancia fiscal" : "una foto"} (${file.kind})` });
  const ext = file.type === "application/pdf" ? "pdf" : file.type.split("/")[1];
  return new Response(new Uint8Array(file.data), {
    headers: {
      "Content-Type": file.type,
      "Content-Disposition": `inline; filename="${file.kind.toLowerCase()}.${ext}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "sandbox",
    },
  });
}
