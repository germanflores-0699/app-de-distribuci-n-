"use server";

import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { db, logEvent } from "@/lib/db";
import { adminVerified, isAdmin } from "@/lib/admin";
import { currentSession, verifyPassword } from "@/lib/session";
import { decrypt, encrypt } from "@/lib/secret";
import { newRecoveryCodes, newTotpSecret, spendRecoveryCode, verifyTotp } from "@/lib/totp";
import { pendingSecret, savePendingSecret } from "@/lib/twofa";
import { safeNext } from "../entrar/next";

const MAX_FAILS = 5;
const WINDOW_MIN = 15;

async function adminSession() {
  const session = await currentSession();
  if (!session) redirect("/entrar?next=/admin");
  if (!isAdmin(session.user.email)) notFound();
  return session;
}

/** Intentos fallidos recientes de este usuario (código de dos pasos o contraseña al configurarlo). */
async function tooManyFails(userId: string) {
  const since = new Date(Date.now() - WINDOW_MIN * 60_000);
  return (await db.auditLog.count({ where: { action: "2FA_FAILED", actorUserId: userId, createdAt: { gte: since } } })) >= MAX_FAILS;
}

/** Crea el secreto nuevo (cifrado en una cookie de 15 minutos) para mostrar el código QR. */
export async function startSetup() {
  const session = await adminSession();
  if (session.user.totpEnabledAt && !adminVerified(session)) redirect("/acceso-dueno/verificar");
  await savePendingSecret(newTotpSecret());
  redirect("/acceso-dueno/configurar");
}

export type SetupState = { error?: string; codes?: string[] } | null;

/** Confirma la app de códigos: contraseña + el primer código. Devuelve los códigos de respaldo (se muestran una vez). */
export async function confirmSetup(_: SetupState, form: FormData): Promise<SetupState> {
  const session = await adminSession();
  const user = session.user;
  if (user.totpEnabledAt && !adminVerified(session)) return { error: "Primero pon tu código actual." };
  if (await tooManyFails(user.id)) return { error: `Demasiados intentos. Espera ${WINDOW_MIN} minutos.` };
  const secret = await pendingSecret();
  if (!secret) return { error: "Se venció el código QR. Recarga la página para ver uno nuevo." };
  const fail = async (msg: string) => {
    await logEvent({ action: "2FA_FAILED", entity: "User", entityId: user.id, orgId: user.organizationId, summary: msg });
    return { error: msg };
  };
  if (!verifyPassword(String(form.get("password") ?? ""), user.passwordHash)) return fail("Contraseña incorrecta.");
  if (!verifyTotp(secret, String(form.get("code") ?? ""))) return fail("El código no coincide. Revisa la hora de tu celular y vuelve a intentar.");

  const { codes, hashes } = newRecoveryCodes();
  await db.user.update({ where: { id: user.id }, data: { totpSecret: encrypt(secret), totpEnabledAt: new Date(), recoveryCodes: JSON.stringify(hashes) } });
  // Si alguien más tenía sesión abierta con esta cuenta, se cierra.
  await db.session.deleteMany({ where: { userId: user.id, id: { not: session.id } } });
  await db.session.update({ where: { id: session.id }, data: { adminVerifiedAt: new Date() } });
  await logEvent({ action: "2FA_ENABLED", entity: "User", entityId: user.id, orgId: user.organizationId, summary: "Activó la verificación en dos pasos" });
  return { codes };
}

/** Pide el código de la app (o uno de respaldo) para abrir el panel del dueño por 12 horas. */
export async function verifyAdmin(_: string | null, form: FormData): Promise<string | null> {
  const session = await adminSession();
  const user = session.user;
  if (!user.totpEnabledAt || !user.totpSecret) redirect("/acceso-dueno/configurar");
  if (await tooManyFails(user.id)) return `Demasiados intentos. Espera ${WINDOW_MIN} minutos.`;
  const code = String(form.get("code") ?? "").trim();
  let ok = /^\d{6}$/.test(code.replace(/\s/g, "")) && verifyTotp(decrypt(user.totpSecret), code);
  let usedRecovery = false;
  if (!ok) {
    const left = spendRecoveryCode(user.recoveryCodes, code);
    if (left) {
      await db.user.update({ where: { id: user.id }, data: { recoveryCodes: JSON.stringify(left) } });
      ok = usedRecovery = true;
    }
  }
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim();
  if (!ok) {
    await logEvent({ action: "2FA_FAILED", entity: "User", entityId: user.id, orgId: user.organizationId, summary: `Código incorrecto${ip ? ` desde ${ip}` : ""}` });
    return "El código no coincide.";
  }
  await db.session.update({ where: { id: session.id }, data: { adminVerifiedAt: new Date() } });
  await logEvent({ action: "2FA_OK", entity: "User", entityId: user.id, orgId: user.organizationId, summary: usedRecovery ? "Entró al panel con un código de respaldo" : "Entró al panel del dueño" });
  redirect(safeNext(form.get("next")).startsWith("/admin") ? safeNext(form.get("next")) : "/admin");
}
