/** Utilidades de las estadísticas de visitas (anónimas). */

const BOT = /bot|crawl|spider|slurp|bingpreview|facebookexternalhit|whatsapp|telegram|discord|preview|headless|lighthouse|curl|wget|python|axios|node-fetch|vercel/i;

export function isBot(ua: string | null | undefined): boolean {
  return !ua || BOT.test(ua);
}

export function deviceOf(ua: string): "MOBILE" | "TABLET" | "DESKTOP" {
  if (/ipad|tablet|(android(?!.*mobile))/i.test(ua)) return "TABLET";
  if (/mobi|iphone|android/i.test(ua)) return "MOBILE";
  return "DESKTOP";
}

/** Solo el dominio de donde llegó; vacío si llegó desde el mismo sitio o directo. */
export function refHost(referrer: string | null | undefined, ownHost: string | null | undefined): string | null {
  if (!referrer) return null;
  try {
    const host = new URL(referrer).hostname.replace(/^www\./, "").replace(/^(l|lm|m)\.(facebook|instagram)\.com$/, "$2.com");
    if (!host || host === ownHost?.replace(/^www\./, "")) return null;
    return host.slice(0, 120);
  } catch {
    return null;
  }
}

/** Ruta sin parámetros (pueden traer tokens) y sin ids largos repetidos, para agrupar. */
export function cleanPath(path: unknown): string | null {
  if (typeof path !== "string" || !path.startsWith("/") || path.startsWith("//")) return null;
  const p = path.split(/[?#]/)[0].slice(0, 200);
  if (p.startsWith("/admin") || p.startsWith("/api")) return null;
  return p;
}

export const DEVICE_LABEL: Record<string, string> = { MOBILE: "Celular", TABLET: "Tableta", DESKTOP: "Computadora" };

/** Nombre de cada página para leer las estadísticas. */
export function pageLabel(path: string): string {
  if (path === "/") return "Inicio";
  const [, a, b] = path.split("/");
  const map: Record<string, string> = {
    mercado: "Mercado", descubre: "Descubre", entrar: "Entrar", panel: "Panel", rastreo: "Rastreo de envío", baja: "Darse de baja",
    producto: "Producto", productos: "Producto", marcas: "Marca",
  };
  if (a === "registro") return b === "marcas" ? "Registro de marcas" : "Link de registro de una marca";
  return map[a] ? (b && a === "panel" ? `Panel › ${b}` : map[a]) : path;
}
