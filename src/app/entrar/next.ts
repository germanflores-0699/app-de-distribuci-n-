/** Solo deja regresar a rutas internas (evita redirigir a otros sitios). */
export function safeNext(next: unknown): string {
  return typeof next === "string" && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\")
    ? next
    : "/panel";
}
