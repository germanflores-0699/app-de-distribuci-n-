export const IMAGE_TYPES = ["image/webp", "image/jpeg", "image/png"];
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

/** URL pública de la foto de un producto, o null si no tiene. */
export function productImageUrl(p: { id: string; imageUpdatedAt?: Date | null }): string | null {
  return p.imageUpdatedAt ? `/api/productos/${p.id}/imagen?v=${p.imageUpdatedAt.getTime()}` : null;
}
