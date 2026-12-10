import nodemailer from "nodemailer";
import { decrypt } from "./secret";

/** Proveedores comunes, para que la marca solo ponga su correo y contraseña de aplicación. */
export const SMTP_PRESETS: Record<string, { label: string; host: string; port: number; help: string }> = {
  gmail: {
    label: "Gmail o Google Workspace",
    host: "smtp.gmail.com",
    port: 465,
    help: "Usa una “contraseña de aplicación” de Google (myaccount.google.com/apppasswords), no tu contraseña normal. Necesitas tener activada la verificación en dos pasos.",
  },
  outlook: {
    label: "Outlook / Hotmail / Microsoft 365",
    host: "smtp.office365.com",
    port: 587,
    help: "Usa tu correo y contraseña. Si tienes verificación en dos pasos, crea una contraseña de aplicación en tu cuenta Microsoft.",
  },
  zoho: { label: "Zoho Mail", host: "smtp.zoho.com", port: 465, help: "Usa una contraseña específica de aplicación de Zoho." },
  otro: { label: "Otro (datos de tu proveedor)", host: "", port: 465, help: "Pide a tu proveedor el servidor SMTP y el puerto." },
};

export type SmtpAccount = {
  fromName: string;
  fromEmail: string;
  smtpHost: string;
  smtpPort: number;
  smtpUser: string;
  smtpPassword: string; // cifrada
};

export function transportFor(a: SmtpAccount) {
  return nodemailer.createTransport({
    host: a.smtpHost,
    port: a.smtpPort,
    secure: a.smtpPort === 465,
    auth: { user: a.smtpUser, pass: decrypt(a.smtpPassword) },
    connectionTimeout: 15000,
  });
}

export async function sendMail(
  transport: ReturnType<typeof transportFor>,
  a: SmtpAccount,
  msg: { to: string; subject: string; text: string; unsubscribeUrl?: string },
): Promise<void> {
  await transport.sendMail({
    from: { name: a.fromName, address: a.fromEmail },
    to: msg.to,
    subject: msg.subject,
    text: msg.text,
    headers: msg.unsubscribeUrl ? { "List-Unsubscribe": `<${msg.unsubscribeUrl}>` } : undefined,
  });
}
