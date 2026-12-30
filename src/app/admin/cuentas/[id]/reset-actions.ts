"use server";

import { db, logEvent } from "@/lib/db";
import { requireAdmin } from "@/lib/admin";
import { ADMIN_RESET_HOURS, createResetLink } from "@/lib/password-reset";

/** El dueño crea un enlace de contraseña nueva para un usuario, para mandárselo por WhatsApp o correo. */
export async function adminResetLink(_: string | null, form: FormData): Promise<string | null> {
  const admin = await requireAdmin();
  const user = await db.user.findUnique({ where: { id: String(form.get("userId") ?? "") } });
  if (!user) return null;
  const link = await createResetLink(user.id, admin.email, ADMIN_RESET_HOURS);
  await logEvent({ action: "RESET_LINK", entity: "User", entityId: user.id, orgId: user.organizationId, summary: `Enlace de contraseña nueva para ${user.email}` });
  return link;
}
