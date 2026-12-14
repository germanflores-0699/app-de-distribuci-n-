/** Países de las marcas (código ISO de 2 letras). México primero; el resto, para marcas de fuera. */
export const COUNTRIES: Record<string, { name: string; flag: string }> = {
  MX: { name: "México", flag: "🇲🇽" },
  US: { name: "Estados Unidos", flag: "🇺🇸" },
  CA: { name: "Canadá", flag: "🇨🇦" },
  GT: { name: "Guatemala", flag: "🇬🇹" },
  CO: { name: "Colombia", flag: "🇨🇴" },
  PE: { name: "Perú", flag: "🇵🇪" },
  CL: { name: "Chile", flag: "🇨🇱" },
  AR: { name: "Argentina", flag: "🇦🇷" },
  ES: { name: "España", flag: "🇪🇸" },
  IT: { name: "Italia", flag: "🇮🇹" },
  FR: { name: "Francia", flag: "🇫🇷" },
};

export function countryOf(code: string | null | undefined) {
  const c = (code ?? "MX").toUpperCase();
  return COUNTRIES[c] ?? { name: c, flag: "🌎" };
}

/** Filtro de origen de la sección Descubre. */
export type Origin = "todo" | "mx" | "mundo";
export function parseOrigin(v: string | undefined): Origin {
  return v === "mx" || v === "mundo" ? v : "todo";
}
