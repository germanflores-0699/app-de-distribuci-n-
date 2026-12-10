/** Catálogos del SAT para los datos fiscales del comercio (como el formulario de LYTO). */

export const PERSON_TYPES: Record<string, string> = {
  FISICA: "Persona física",
  MORAL: "Persona moral",
};

// c_RegimenFiscal del SAT, separados por tipo de persona
export const TAX_REGIMES: Record<string, [string, string][]> = {
  FISICA: [
    ["605", "Sueldos y salarios"],
    ["606", "Arrendamiento"],
    ["607", "Enajenación o adquisición de bienes"],
    ["608", "Demás ingresos"],
    ["611", "Ingresos por dividendos"],
    ["612", "Actividades empresariales y profesionales"],
    ["614", "Ingresos por intereses"],
    ["615", "Obtención de premios"],
    ["616", "Sin obligaciones fiscales"],
    ["621", "Incorporación fiscal"],
    ["625", "Plataformas tecnológicas"],
    ["626", "Régimen Simplificado de Confianza (RESICO)"],
  ],
  MORAL: [
    ["601", "General de Ley Personas Morales"],
    ["603", "Personas morales con fines no lucrativos"],
    ["620", "Sociedades cooperativas de producción"],
    ["622", "Actividades agrícolas, ganaderas, silvícolas y pesqueras"],
    ["623", "Opcional para grupos de sociedades"],
    ["624", "Coordinados"],
    ["626", "Régimen Simplificado de Confianza (RESICO)"],
  ],
};

// c_UsoCFDI que tienen sentido para un negocio que compra producto
export const CFDI_USES: [string, string][] = [
  ["G01", "Adquisición de mercancías"],
  ["G03", "Gastos en general"],
  ["S01", "Sin efectos fiscales"],
];

/** RFC: 13 caracteres persona física, 12 persona moral. */
export function validRfc(rfc: string, personType: string): boolean {
  const r = rfc.trim().toUpperCase();
  return personType === "MORAL"
    ? /^[A-ZÑ&]{3}\d{6}[A-Z0-9]{3}$/.test(r)
    : /^[A-ZÑ&]{4}\d{6}[A-Z0-9]{3}$/.test(r);
}

export const FILE_KINDS: Record<string, { label: string; hint: string; pdf?: boolean }> = {
  CSF: { label: "Constancia de Situación Fiscal (PDF)", hint: "La descargas del SAT. Máximo 2 MB.", pdf: true },
  FACADE: { label: "Fachada del negocio", hint: "Que se vea el nombre y la entrada." },
  FRIDGE: { label: "Refrigerador o exhibidor", hint: "Donde iría el producto." },
  INTERIOR: { label: "Interior del negocio", hint: "Una vista general." },
};
export const PHOTO_KINDS = ["FACADE", "FRIDGE", "INTERIOR"] as const;
export const MAX_PDF_BYTES = 2 * 1024 * 1024;
export const MAX_PHOTO_BYTES = 1024 * 1024; // el navegador las reduce antes de subirlas
