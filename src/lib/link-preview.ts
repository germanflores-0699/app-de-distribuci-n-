export const LINK_TITLE_MAX = 90;
export const LINK_DESCRIPTION_MAX = 200;
export const LINK_IMAGE_MAX_BYTES = 1024 * 1024; // el navegador la manda ya recortada (1200x630 JPG)

type Brand = { name: string };
type Card = { title: string; description: string; imageType?: string | null; updatedAt?: Date } | null | undefined;

/** Título por omisión del link de registro de una marca. */
export function defaultLinkTitle(brand: Brand): string {
  return `Únete a ${brand.name} y pruébalo gratis en tu negocio 🚀`;
}

/** Descripción por omisión (la línea gris debajo del título en WhatsApp). */
export function defaultLinkDescription(brand: Brand, offer: string): string {
  return offer
    ? `Te mandamos ${offer} para que veas cómo se vende en tu negocio. El envío va por tu cuenta. Regístrate en un minuto.`
    : `Recibe una prueba de ${brand.name} para tu negocio. El envío va por tu cuenta. Regístrate en un minuto.`;
}

/** Lo que se ve al compartir el link: lo que escribió la marca o, si lo dejó vacío, lo de Mu9. */
export function linkPreview(brand: Brand, offer: string, card: Card) {
  return {
    title: card?.title.trim() || defaultLinkTitle(brand),
    description: card?.description.trim() || defaultLinkDescription(brand, offer),
    customTitle: !!card?.title.trim(),
    customImage: !!card?.imageType,
  };
}
