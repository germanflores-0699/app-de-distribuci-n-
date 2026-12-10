import { db } from "@/lib/db";
import { CFDI_USES, FILE_KINDS, MAX_PDF_BYTES, MAX_PHOTO_BYTES, PERSON_TYPES, PHOTO_KINDS, TAX_REGIMES, validRfc } from "@/lib/fiscal";

export type Ask = { fiscal: boolean; photos: boolean };
type FileIn = { kind: string; data: Buffer; type: string; name: string };
type Fiscal = { personType: string; rfc: string; legalName: string; taxRegime: string; cfdiUse: string; taxPostalCode: string };

/** Lo que pide la marca. Sin diseño guardado, pide todo (como LYTO). */
export function askOf(card: { askFiscal: boolean; askPhotos: boolean } | null | undefined): Ask {
  return { fiscal: card?.askFiscal ?? true, photos: card?.askPhotos ?? true };
}

/** Qué le falta a un comercio para lo que pide la marca (para no pedirle dos veces lo mismo). */
export async function missingDocs(orgId: string, ask: Ask): Promise<Ask> {
  if (!ask.fiscal && !ask.photos) return ask;
  const [org, files] = await Promise.all([
    db.organization.findUnique({ where: { id: orgId }, select: { rfc: true } }),
    db.businessFile.findMany({ where: { organizationId: orgId }, select: { kind: true } }),
  ]);
  const have = new Set(files.map((f) => f.kind));
  return {
    fiscal: ask.fiscal && !(org?.rfc && have.has("CSF")),
    photos: ask.photos && !PHOTO_KINDS.every((k) => have.has(k)),
  };
}

/** Revisa los datos fiscales y archivos del formulario. Devuelve un error en palabras simples, o los datos. */
export async function readBusinessDocs(form: FormData, ask: Ask): Promise<{ error: string } | { fiscal: Fiscal | null; files: FileIn[] }> {
  const get = (k: string) => String(form.get(k) ?? "").trim();
  let fiscal: Fiscal | null = null;
  const files: FileIn[] = [];

  if (ask.fiscal) {
    const personType = get("personType");
    if (!PERSON_TYPES[personType]) return { error: "Elige el tipo de persona (física o moral)." };
    const rfc = get("rfc").toUpperCase();
    if (!validRfc(rfc, personType)) return { error: personType === "MORAL" ? "El RFC de persona moral tiene 12 caracteres." : "El RFC de persona física tiene 13 caracteres." };
    const legalName = get("legalName").toUpperCase();
    if (legalName.length < 2) return { error: "Escribe la razón social como aparece en tu constancia." };
    const taxRegime = get("taxRegime");
    if (!TAX_REGIMES[personType].some(([c]) => c === taxRegime)) return { error: "Elige tu régimen fiscal." };
    const cfdiUse = get("cfdiUse");
    if (!CFDI_USES.some(([c]) => c === cfdiUse)) return { error: "Elige el uso de CFDI." };
    const taxPostalCode = get("taxPostalCode");
    if (!/^\d{5}$/.test(taxPostalCode)) return { error: "El código postal fiscal tiene 5 dígitos." };
    fiscal = { personType, rfc, legalName, taxRegime, cfdiUse, taxPostalCode };

    const csf = form.get("file_CSF");
    if (!(csf instanceof File) || csf.size === 0) return { error: "Sube tu Constancia de Situación Fiscal en PDF." };
    if (csf.type !== "application/pdf") return { error: "La constancia debe ser un PDF." };
    if (csf.size > MAX_PDF_BYTES) return { error: "La constancia pesa demasiado (máximo 2 MB)." };
    files.push({ kind: "CSF", data: Buffer.from(await csf.arrayBuffer()), type: csf.type, name: csf.name.slice(0, 120) });
  }

  if (ask.photos) {
    for (const kind of PHOTO_KINDS) {
      const f = form.get(`file_${kind}`);
      const label = FILE_KINDS[kind].label.toLowerCase();
      if (!(f instanceof File) || f.size === 0) return { error: `Sube la foto de ${label}.` };
      if (!["image/jpeg", "image/png", "image/webp"].includes(f.type)) return { error: `La foto de ${label} debe ser JPG, PNG o WebP.` };
      if (f.size > MAX_PHOTO_BYTES) return { error: `La foto de ${label} pesa demasiado.` };
      files.push({ kind, data: Buffer.from(await f.arrayBuffer()), type: f.type, name: f.name.slice(0, 120) });
    }
  }
  return { fiscal, files };
}

/** Guarda los datos fiscales y archivos en el perfil del comercio. */
export async function saveBusinessDocs(orgId: string, docs: { fiscal: Fiscal | null; files: FileIn[] }): Promise<void> {
  await db.$transaction([
    ...(docs.fiscal ? [db.organization.update({ where: { id: orgId }, data: docs.fiscal })] : []),
    ...docs.files.map((f) =>
      db.businessFile.upsert({
        where: { organizationId_kind: { organizationId: orgId, kind: f.kind } },
        update: { data: f.data, type: f.type, name: f.name, createdAt: new Date() },
        create: { organizationId: orgId, ...f },
      }),
    ),
  ]);
}
