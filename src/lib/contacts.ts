/** Mensaje que recibe el comercio cuando una marca pica "Contactar". */
export function contactMessage(brand: string, product: string | null, place: string, link: string | null): string {
  const what = product ? `${product} de ${brand}` : `los productos de ${brand}`;
  const tail = link ? ` El producto de prueba va por nuestra cuenta y ustedes solo pagan el envío. Pueden pedirlo aquí: ${link}` : "";
  return `Hola, ${place}. Nos gustaría ver cómo meter ${what} en su negocio.${tail}`;
}

export const CONTACT_STATUS: Record<string, string> = {
  SENT: "Solicitud enviada",
  REPLIED: "Respondió",
  INTERESTED: "¡Le interesa!",
  DECLINED: "No por ahora",
  OPTED_OUT: "No quiere mensajes",
};
