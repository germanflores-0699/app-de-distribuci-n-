import { createHash, randomBytes } from "node:crypto";
import nodemailer from "nodemailer";
import { db } from "./db";
import { baseUrl } from "./share";

/** Cuánto dura un enlace para poner contraseña nueva. */
export const RESET_HOURS = 1;
/** El enlace que crea el dueño dura más, para que alcance a mandarlo por WhatsApp. */
export const ADMIN_RESET_HOURS = 24;

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

/** Crea un enlace de un solo uso. En la base solo queda el hash del token. */
export async function createResetLink(userId: string, createdBy: string, hours = RESET_HOURS): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  await db.passwordReset.create({
    data: { tokenHash: hashToken(token), userId, createdBy, expiresAt: new Date(Date.now() + hours * 3600_000) },
  });
  return `${await baseUrl()}/recuperar/${token}`;
}

/** El enlace vigente que corresponde a ese token, o null si no existe, ya se usó o venció. */
export async function findValidReset(token: string) {
  if (!/^[A-Za-z0-9_-]{20,100}$/.test(token)) return null;
  const reset = await db.passwordReset.findUnique({ where: { tokenHash: hashToken(token) }, include: { user: true } });
  if (!reset || reset.usedAt || reset.expiresAt < new Date()) return null;
  return reset;
}

/**
 * Correo de Mu9 para avisos del sistema (recuperar contraseña). Es otro que el correo de cada marca.
 * PENDIENTE (llenar en Vercel): MU9_SMTP_HOST, MU9_SMTP_PORT, MU9_SMTP_USER, MU9_SMTP_PASSWORD y
 * MU9_MAIL_FROM (ej. "Mu9 <hola@mu9.mx>"). Sin ellos no sale el correo y la persona ve que le pida
 * el enlace a Mu9; el dueño lo crea en /admin → la cuenta → Usuarios.
 */
export function systemMailConfigured(): boolean {
  return Boolean(process.env.MU9_SMTP_HOST && process.env.MU9_SMTP_USER && process.env.MU9_SMTP_PASSWORD);
}

export async function sendResetEmail(to: string, name: string, link: string): Promise<void> {
  const port = Number(process.env.MU9_SMTP_PORT ?? 465);
  const transport = nodemailer.createTransport({
    host: process.env.MU9_SMTP_HOST,
    port,
    secure: port === 465,
    auth: { user: process.env.MU9_SMTP_USER, pass: process.env.MU9_SMTP_PASSWORD },
    connectionTimeout: 15000,
  });
  await transport.sendMail({
    from: process.env.MU9_MAIL_FROM || process.env.MU9_SMTP_USER,
    to,
    subject: "Tu enlace para poner una contraseña nueva en Mu9",
    text: [
      `Hola ${name}:`,
      "",
      "Pediste poner una contraseña nueva en Mu9. Abre este enlace (dura 1 hora y sirve una sola vez):",
      link,
      "",
      "Si no fuiste tú, ignora este correo: tu contraseña sigue igual.",
    ].join("\n"),
  });
}
