"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { db, logEvent } from "@/lib/db";
import { createSession, destroySession, verifyPassword } from "@/lib/session";
import { safeNext } from "./next";

export async function login(_: string | null, form: FormData): Promise<string | null> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  const user = await db.user.findUnique({ where: { email } });

  // Contra quien intenta adivinar contraseñas: 5 errores por cuenta o 20 por conexión cada 15 minutos.
  const since = new Date(Date.now() - 15 * 60_000);
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || null;
  const [byAccount, byIp] = await Promise.all([
    user ? db.auditLog.count({ where: { action: "LOGIN_FAILED", entityId: user.id, createdAt: { gte: since } } }) : 0,
    ip ? db.auditLog.count({ where: { action: "LOGIN_FAILED", ip, createdAt: { gte: since } } }) : 0,
  ]);
  if (byAccount >= 5 || byIp >= 20) return "Demasiados intentos. Espera 15 minutos y vuelve a intentar.";

  if (!user || !verifyPassword(password, user.passwordHash)) {
    await logEvent({ action: "LOGIN_FAILED", entity: "Session", entityId: user?.id ?? null, orgId: user?.organizationId ?? null, summary: `Contraseña incorrecta para ${email.slice(0, 120)}` });
    return "Correo o contraseña incorrectos.";
  }
  await createSession(user.id);
  // La bitácora lee la sesión de la cookie, que en esta misma petición aún no llega: se anota quién entró.
  await logEvent({ action: "LOGIN", entity: "Session", entityId: user.id, orgId: user.organizationId, summary: `Entró ${user.email}`, actorUserId: user.id, actorEmail: user.email });
  redirect(safeNext(form.get("next")));
}

export async function logout() {
  await destroySession();
  redirect("/");
}
