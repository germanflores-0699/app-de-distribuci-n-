import { db } from "@/lib/db";
import { sendMail, transportFor } from "@/lib/mailer";
import { baseUrl } from "@/lib/share";

type TrialInfo = {
  contactName: string; phone: string | null; email: string | null; address: string | null; neighborhood: string | null;
  postalCode: string | null; city: string | null; state: string | null; socials: string | null; comments: string | null;
};

/** Texto de una solicitud de prueba, para el aviso por correo y el mensaje de WhatsApp. */
export function trialRequestText(brand: string, shop: string, t: TrialInfo): string {
  const where = [t.address, t.neighborhood, t.postalCode && `C.P. ${t.postalCode}`, t.city, t.state].filter(Boolean).join(", ");
  return [
    `Hola ${brand}, soy ${t.contactName} de ${shop}. Acabo de pedir su prueba en Mu9.`,
    where && `Dirección: ${where}`,
    t.phone && `Teléfono: ${t.phone}`,
    t.email && `Correo: ${t.email}`,
    t.socials && `Redes: ${t.socials}`,
    t.comments && `Comentarios: ${t.comments}`,
  ].filter(Boolean).join("\n");
}

/** Usuario de Instagram limpio (sin @ ni URL), o null. */
export function instagramUser(v: string | null | undefined): string | null {
  const u = (v ?? "").trim().replace(/^https?:\/\/(www\.)?instagram\.com\//i, "").replace(/^@/, "").replace(/[/?].*$/, "");
  return /^[A-Za-z0-9._]{1,30}$/.test(u) ? u : null;
}

/**
 * Avisa a la marca por correo que un comercio pidió su prueba. Sale desde el correo que la marca
 * conectó en Mu9 hacia la dirección que eligió. Si no hay correo conectado o falla, no pasa nada:
 * la solicitud igual queda en su panel.
 */
export async function emailBrandAboutTrial(trialId: string): Promise<void> {
  try {
    const trial = await db.trialRequest.findUnique({
      where: { id: trialId },
      include: { shop: true, brand: { include: { shareCard: true, emailAccount: true } } },
    });
    const to = trial?.brand.shareCard?.notifyEmail;
    const account = trial?.brand.emailAccount;
    if (!trial || !to || !account?.verifiedAt) return;
    const transport = transportFor(account);
    const text = `${trialRequestText(trial.brand.name, trial.shop.name, trial)}\n\nRevísala y apruébala en tu panel: ${await baseUrl()}/panel/pruebas`;
    await sendMail(transport, account, { to, subject: `Nueva solicitud de prueba: ${trial.shop.name}`, text });
    transport.close();
  } catch (e) {
    console.error("No se pudo avisar por correo a la marca", e);
  }
}
