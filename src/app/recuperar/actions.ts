"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { db, logEvent } from "@/lib/db";
import { createSession, hashPassword } from "@/lib/session";
import { createResetLink, findValidReset, sendResetEmail, systemMailConfigured } from "@/lib/password-reset";

export type RequestState = { sent?: boolean; error?: string } | null;

/** Pide el enlace por correo. Siempre responde igual, exista o no la cuenta, para no revelar quién está registrado. */
export async function requestReset(_: RequestState, form: FormData): Promise<RequestState> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  if (!email.includes("@")) return { error: "Escribe tu correo." };
  if (!systemMailConfigured()) return { error: "nomail" };

  const since = new Date(Date.now() - 60 * 60_000);
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || null;
  const user = await db.user.findUnique({ where: { email } });
  const [byAccount, byIp] = await Promise.all([
    user ? db.passwordReset.count({ where: { userId: user.id, createdAt: { gte: since } } }) : 0,
    ip ? db.auditLog.count({ where: { action: "RESET_REQUESTED", ip, createdAt: { gte: since } } }) : 0,
  ]);
  if (byIp >= 10) return { error: "Demasiados intentos. Espera una hora y vuelve a intentar." };
  await logEvent({ action: "RESET_REQUESTED", entity: "User", entityId: user?.id ?? null, orgId: user?.organizationId ?? null, summary: `Pidió recuperar contraseña: ${email.slice(0, 120)}` });

  if (user && byAccount < 3) {
    try {
      await sendResetEmail(user.email, user.name, await createResetLink(user.id, "email"));
    } catch (e) {
      console.error("No salió el correo de recuperación", e);
      return { error: "No pudimos mandar el correo. Intenta en unos minutos." };
    }
  }
  return { sent: true };
}

/** Guarda la contraseña nueva, invalida el enlace y las sesiones abiertas, y deja la sesión iniciada. */
export async function resetPassword(_: string | null, form: FormData): Promise<string | null> {
  const token = String(form.get("token") ?? "");
  const password = String(form.get("password") ?? "");
  const confirm = String(form.get("confirm") ?? "");
  if (password.length < 8) return "La contraseña debe tener al menos 8 caracteres.";
  if (password !== confirm) return "Las dos contraseñas no coinciden.";

  const reset = await findValidReset(token);
  if (!reset) return "Este enlace ya se usó o venció. Pide uno nuevo.";
  // Se marca como usado primero y solo si nadie más lo usó en este instante.
  const claimed = await db.passwordReset.updateMany({ where: { id: reset.id, usedAt: null }, data: { usedAt: new Date() } });
  if (claimed.count !== 1) return "Este enlace ya se usó o venció. Pide uno nuevo.";

  await db.user.update({ where: { id: reset.userId }, data: { passwordHash: hashPassword(password) } });
  await db.session.deleteMany({ where: { userId: reset.userId } });
  await logEvent({ action: "PASSWORD_RESET", entity: "User", entityId: reset.userId, orgId: reset.user.organizationId, summary: `Puso contraseña nueva ${reset.user.email}`, actorUserId: reset.userId, actorEmail: reset.user.email });
  await createSession(reset.userId);
  redirect("/panel");
}
