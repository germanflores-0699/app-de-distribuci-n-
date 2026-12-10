"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireBrand } from "@/lib/auth";
import { encrypt, hasSecret } from "@/lib/secret";
import { SMTP_PRESETS, sendMail, transportFor } from "@/lib/mailer";

/**
 * Guarda el correo de la marca y manda un correo de prueba a ella misma.
 * Solo queda listo para enviar si la prueba sale bien.
 */
export async function saveEmailAccount(_: string | null, form: FormData): Promise<string | null> {
  const user = await requireBrand();
  if (!hasSecret()) return "Falta configurar MU9_SECRET en el servidor. Avísale al equipo de Mu9.";
  const preset = SMTP_PRESETS[String(form.get("proveedor"))] ?? SMTP_PRESETS.otro;
  const fromEmail = String(form.get("correo") ?? "").trim().toLowerCase();
  const fromName = String(form.get("nombre") ?? "").trim() || user.organization.name;
  const password = String(form.get("contrasena") ?? "").replace(/\s+/g, "");
  const smtpHost = String(form.get("servidor") ?? "").trim() || preset.host;
  const smtpPort = Number(form.get("puerto")) || preset.port;
  const dailyLimit = Math.min(300, Math.max(10, Number(form.get("limite")) || 50));
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fromEmail)) return "Escribe un correo válido.";
  if (!smtpHost) return "Escribe el servidor SMTP de tu proveedor.";

  const existing = await db.emailAccount.findUnique({ where: { organizationId: user.organizationId } });
  if (!password && !existing) return "Escribe la contraseña de aplicación.";
  const smtpPassword = password ? encrypt(password) : existing!.smtpPassword;
  const account = { fromName, fromEmail, smtpHost, smtpPort, smtpUser: fromEmail, smtpPassword };

  try {
    await sendMail(transportFor(account), account, {
      to: fromEmail,
      subject: "Mu9: tu correo quedó conectado",
      text: `Hola, ${fromName}.\n\nEste es un correo de prueba. Si lo recibiste, Mu9 ya puede mandar tus correos a comercios después de que apruebes cada lote.\n\nMu9`,
    });
  } catch (e) {
    const why = e instanceof Error ? e.message : "";
    return `No pudimos entrar a tu correo. Revisa la contraseña de aplicación y el servidor. (${why.slice(0, 140)})`;
  }

  await db.emailAccount.upsert({
    where: { organizationId: user.organizationId },
    update: { ...account, dailyLimit, verifiedAt: new Date() },
    create: { ...account, dailyLimit, verifiedAt: new Date(), organizationId: user.organizationId },
  });
  revalidatePath("/panel/correo");
  revalidatePath("/panel/prospectos");
  return `Listo. Te mandamos un correo de prueba a ${fromEmail}.`;
}

export async function removeEmailAccount(): Promise<void> {
  const user = await requireBrand();
  await db.emailAccount.deleteMany({ where: { organizationId: user.organizationId } });
  revalidatePath("/panel/correo");
  revalidatePath("/panel/prospectos");
}
