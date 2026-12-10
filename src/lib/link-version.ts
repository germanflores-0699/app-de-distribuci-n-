import { createHash } from "node:crypto";

/**
 * Versión de la imagen del link. Va en la URL (?v=) porque WhatsApp y Facebook guardan la imagen
 * por URL: si la marca cambia algo, la URL cambia y se ve la nueva.
 */
export function linkImageVersion(parts: (string | number | Date | null | undefined)[]): string {
  const raw = parts.map((p) => (p instanceof Date ? p.getTime() : p ?? "")).join("|");
  return createHash("sha1").update(raw).digest("hex").slice(0, 10);
}
