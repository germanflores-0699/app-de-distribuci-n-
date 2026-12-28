import { whatsappLink } from "./trials";

/**
 * Mensajes que Mu9 redacta para que la marca contacte a un comercio.
 * Nada se envía solo: cada botón abre WhatsApp, el correo o la red social con el texto listo,
 * y la marca decide si lo manda. Todos dicen quién escribe y cómo pedir que no le escriban más.
 */
export type DraftInput = {
  brand: string;
  sender?: string | null; // persona que escribe
  product?: string | null;
  place: string;
  city?: string | null;
  offer?: string | null; // "12 piezas de regalo + 12 piezas a consignación"
  link?: string | null; // link de registro de la marca
  unsubscribeUrl?: string | null; // solo en correos automáticos
};

export const CHANNELS = ["whatsapp", "email", "instagram", "facebook", "phone"] as const;
export type Channel = (typeof CHANNELS)[number];

export const CHANNEL_LABEL: Record<string, string> = {
  app: "Mu9",
  whatsapp: "WhatsApp",
  email: "Correo",
  instagram: "Instagram",
  facebook: "Facebook",
  phone: "Llamada",
};

export const OPT_OUT_LINE = "Si prefieren que no les escribamos, respondan NO y no volvemos a hacerlo.";

function what(d: DraftInput): string {
  return d.product ? `${d.product}, de ${d.brand},` : `los productos de ${d.brand}`;
}

function who(d: DraftInput): string {
  return d.sender ? `${d.sender}, de ${d.brand}` : d.brand;
}

function offerLine(d: DraftInput): string {
  if (d.offer) return `Nos gustaría mandarles una prueba sin compromiso (${d.offer}) para ver cómo se mueve con sus clientes. Ustedes solo pagan el envío.`;
  return "Nos gustaría mandarles una prueba sin compromiso para ver cómo se mueve con sus clientes. Ustedes solo pagan el envío.";
}

/** WhatsApp: corto y directo. */
export function draftWhatsApp(d: DraftInput): string {
  return [
    `Hola, ${d.place}. Les escribe ${who(d)}.`,
    `Creemos que ${what(d)} puede funcionar muy bien en su negocio. ${offerLine(d)}`,
    d.link ? `Si les interesa, pueden pedirla aquí: ${d.link}` : "¿Con quién podría platicar sobre esto?",
    OPT_OUT_LINE,
  ].join("\n\n");
}

/** DM de Instagram o Facebook: más corto todavía. Se pega a mano. */
export function draftDM(d: DraftInput): string {
  return [
    `¡Hola, ${d.place}! Somos ${d.brand}.`,
    `${offerLine(d)}${d.link ? ` Pueden pedirla aquí: ${d.link}` : " ¿Les interesa?"}`,
    OPT_OUT_LINE,
  ].join(" ");
}

/** Correo: con asunto, un poco más formal. */
export function draftEmail(d: DraftInput): { subject: string; body: string } {
  const subject = `Producto de prueba de ${d.product ?? d.brand} para ${d.place}`;
  const body = [
    `Hola, equipo de ${d.place}:`,
    `Mi nombre es ${who(d)}. Encontramos su negocio${d.city ? ` en ${d.city}` : ""} y creemos que ${what(d)} encaja muy bien con lo que ofrecen.`,
    offerLine(d),
    d.link ? `Si les interesa, pueden pedir la prueba en este link: ${d.link}` : "Si les interesa, respondan este correo y les contamos más.",
    "Quedamos atentos a sus comentarios.",
    `Saludos,\n${d.sender ?? d.brand}\n${d.brand}`,
    `Les escribimos porque su correo aparece como contacto del negocio en el directorio público del INEGI. ${
      d.unsubscribeUrl
        ? `Si prefieren no recibir más correos de ${d.brand}, entren aquí: ${d.unsubscribeUrl}`
        : "Si prefieren no recibir más correos, respondan NO y no volvemos a escribirles."
    }`,
  ].join("\n\n");
  return { subject, body };
}

export function mailtoLink(email: string | null | undefined, subject: string, body: string): string | null {
  if (!email) return null;
  return `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

/** Busca la cuenta de Instagram del negocio (Google la encuentra mejor que Instagram sin sesión). */
export function instagramSearchLink(place: string, city?: string | null): string {
  return `https://www.google.com/search?q=${encodeURIComponent(`${place} ${city ?? ""} site:instagram.com`.replace(/\s+/g, " "))}`;
}

export function facebookSearchLink(place: string, city?: string | null): string {
  return `https://www.facebook.com/search/pages/?q=${encodeURIComponent(`${place} ${city ?? ""}`.trim())}`;
}

export function telLink(phone: string | null | undefined): string | null {
  const digits = (phone ?? "").replace(/\D/g, "");
  return digits.length >= 7 ? `tel:${digits.length === 10 ? `+52${digits}` : digits}` : null;
}

/** Todos los enlaces y textos para contactar a un comercio. */
export function outreachFor(
  d: DraftInput,
  place: { phone: string | null; email: string | null },
): { whatsapp: string | null; email: string | null; tel: string | null; instagram: string; facebook: string; dm: string; texts: Record<string, string> } {
  const mail = draftEmail(d);
  const wa = draftWhatsApp(d);
  const dm = draftDM(d);
  return {
    // el texto exacto de cada canal, para guardarlo en el historial del comercio
    texts: { whatsapp: wa, email: `${mail.subject}\n\n${mail.body}`, instagram: dm, facebook: dm, phone: "" },
    whatsapp: whatsappLink(place.phone, wa),
    email: mailtoLink(place.email, mail.subject, mail.body),
    tel: telLink(place.phone),
    instagram: instagramSearchLink(d.place, d.city),
    facebook: facebookSearchLink(d.place, d.city),
    dm,
  };
}

/** Agrega un canal a la lista "whatsapp,email" sin repetir. */
export function addChannel(list: string, channel: string): string {
  const set = new Set(list.split(",").map((s) => s.trim()).filter(Boolean));
  set.add(channel);
  return [...set].join(",");
}

/** Correos por lote en el envío automático (cada lote lo aprueba la marca). */
export const MAX_BATCH = 50;
