"use server";

import { redirect } from "next/navigation";
import { emailBrandAboutTrial } from "@/lib/trial-notify";
import { askOf, missingDocs, readBusinessDocs, saveBusinessDocs } from "@/lib/business-docs";
import { revalidatePath } from "next/cache";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { db } from "@/lib/db";
import { STATE_NAMES, locate } from "@/lib/geo";
import { createSession, currentUser, hashPassword } from "@/lib/session";
import { slugify } from "@/lib/text";
import { OPEN_STATUSES, shipsTo } from "@/lib/trials";
import { offerPieces } from "@/lib/performance";

const phone = z
  .string()
  .transform((v) => v.replace(/\D/g, "").replace(/^521?(?=\d{10}$)/, ""))
  .refine((v) => v.length === 10, "El teléfono debe tener 10 dígitos.");

const state = z.enum(STATE_NAMES as [string, ...string[]], { message: "Elige tu estado." });
const city = z.string().trim().min(2, "Escribe tu ciudad.");
const optional = z.string().trim().max(500).optional().transform((v) => v || null);

/** Datos de envío: los pide el formulario de registro de comercio y el de pedir prueba. */
const shipping = z.object({
  state,
  city,
  address: z.string().trim().min(5, "Escribe calle y número."),
  neighborhood: z.string().trim().min(2, "Escribe la colonia."),
  postalCode: z.string().trim().regex(/^\d{5}$/, "El código postal tiene 5 dígitos."),
  phone,
  interior: optional,
  socials: optional,
  comments: optional,
});

const account = z.object({
  token: z.string(),
  orgName: z.string().trim().min(2, "Escribe el nombre de tu marca o comercio."),
  name: z.string().trim().min(2, "Escribe tu nombre."),
  email: z.string().trim().toLowerCase().email("Correo no válido."),
  password: z.string().min(8, "La contraseña necesita al menos 8 caracteres."),
});

const brandSchema = account.extend({ state, city, description: optional, phone: z.preprocess((v) => v || undefined, phone.optional()) });

const shopSchema = account.merge(shipping).extend({
  placeId: z.string().optional(),
  shopType: z.string().optional(),
  wantsTrial: z.literal("on").optional(),
  lastName: z.string().trim().max(80).optional().transform((v) => v || ""),
});

async function uniqueSlug(name: string) {
  const base = slugify(name) || "empresa";
  let slug = base;
  while (await db.organization.findUnique({ where: { slug } })) {
    slug = `${base}-${randomBytes(2).toString("hex")}`;
  }
  return slug;
}

type Shipping = z.infer<typeof shipping>;

/**
 * Crea la solicitud de prueba si la marca tiene oferta activa, envía al estado del comercio y
 * no hay otra solicitud abierta. Devuelve un mensaje de error o null.
 */
async function createTrialRequest(brandId: string, shopId: string, contact: { name: string; email: string }, s: Shipping) {
  const brand = await db.organization.findUnique({ where: { id: brandId }, include: { trialOffer: true } });
  if (!brand?.trialOffer?.active) return "Esta marca no tiene una prueba disponible por ahora.";
  if (!shipsTo(brand, s.state)) return `${brand.name} todavía no envía a ${s.state}.`;
  const open = await db.trialRequest.findFirst({ where: { brandId, shopId, status: { in: OPEN_STATUSES } } });
  if (open) return "Ya pediste la prueba de esta marca. Si ya te llegó, usa “Volver a pedir” en tu panel.";
  const trial = await db.trialRequest.create({
    data: {
      brandId,
      shopId,
      sentUnits: offerPieces(brand.trialOffer),
      contactName: contact.name,
      email: contact.email,
      phone: s.phone,
      address: s.address,
      neighborhood: s.neighborhood,
      postalCode: s.postalCode,
      city: s.city,
      state: s.state,
      socials: s.socials,
      comments: s.comments,
    },
  });
  await emailBrandAboutTrial(trial.id);
  return null;
}

export async function register(_: string | null, form: FormData): Promise<string | null> {
  const raw = Object.fromEntries(form);
  const invite = await db.inviteLink.findUnique({ where: { token: String(raw.token ?? "") } });
  if (!invite) return "Este link de registro no existe.";

  if (invite.kind === "BRAND") {
    const parsed = brandSchema.safeParse(raw);
    if (!parsed.success) return parsed.error.issues[0].message;
    const d = parsed.data;
    if (await db.user.findUnique({ where: { email: d.email } })) return "Ya hay una cuenta con ese correo.";
    const org = await db.organization.create({
      data: {
        kind: "BRAND",
        name: d.orgName,
        slug: await uniqueSlug(d.orgName),
        description: d.description,
        city: d.city,
        state: d.state,
        phone: d.phone ?? null,
        ...locate(d.city, d.state),
        users: { create: { email: d.email, name: d.name, passwordHash: hashPassword(d.password) } },
        // Cada marca nace con su propio link para invitar comercios
        inviteLinks: { create: { token: randomBytes(6).toString("hex"), kind: "SHOP" } },
      },
      include: { users: true },
    });
    await db.inviteLink.update({ where: { id: invite.id }, data: { uses: { increment: 1 } } });
    await createSession(org.users[0].id);
    redirect("/panel/oferta?nueva=1");
  }

  const parsed = shopSchema.safeParse(raw);
  if (!parsed.success) return parsed.error.issues[0].message;
  const d = parsed.data;
  if (await db.user.findUnique({ where: { email: d.email } })) {
    return "Ya hay una cuenta con ese correo. Entra con tu cuenta y vuelve a abrir este link.";
  }
  // Lo que pide la marca dueña del link: datos fiscales, constancia y fotos (como el formulario de LYTO)
  const card = invite.organizationId ? await db.shareCard.findUnique({ where: { organizationId: invite.organizationId } }) : null;
  const docs = invite.organizationId ? await readBusinessDocs(form, askOf(card)) : { fiscal: null, files: [] };
  if ("error" in docs) return docs.error;
  const fullName = `${d.name} ${d.lastName}`.trim();

  let { lat, lng } = locate(d.city, d.state);
  let placeId: string;
  if (d.placeId) {
    const place = await db.place.findUnique({ where: { id: d.placeId }, include: { claimedBy: true } });
    if (!place) return "No encontramos ese comercio en el directorio.";
    if (place.claimedBy) return "Ese comercio ya está registrado. Escríbenos si es tuyo.";
    placeId = place.id;
    lat = place.lat;
    lng = place.lng;
  } else {
    const place = await db.place.create({
      data: {
        source: "signup",
        name: d.orgName,
        address: `${d.address}, ${d.neighborhood}, CP ${d.postalCode}`,
        city: d.city,
        state: d.state,
        lat,
        lng,
        phone: d.phone,
        types: d.shopType || "convenience_store",
      },
    });
    placeId = place.id;
  }

  const org = await db.organization.create({
    data: {
      kind: "SHOP",
      name: d.orgName,
      slug: await uniqueSlug(d.orgName),
      city: d.city,
      state: d.state,
      address: d.address,
      neighborhood: d.neighborhood,
      postalCode: d.postalCode,
      interior: d.interior,
      phone: d.phone,
      instagram: d.socials,
      lat,
      lng,
      placeId,
      invitedById: invite.organizationId,
      users: { create: { email: d.email, name: fullName, passwordHash: hashPassword(d.password) } },
    },
    include: { users: true },
  });
  await saveBusinessDocs(org.id, docs);
  await db.inviteLink.update({ where: { id: invite.id }, data: { uses: { increment: 1 } } });
  await createSession(org.users[0].id);

  if (d.wantsTrial && invite.organizationId) {
    // La cuenta ya existe; si la prueba no procede, el panel lo explica.
    await createTrialRequest(invite.organizationId, org.id, { name: fullName, email: d.email }, d);
  }
  redirect("/panel?bienvenida=1");
}

/** Un comercio que ya tiene cuenta pide la prueba de una marca desde el link de la marca. */
export async function requestTrial(_: string | null, form: FormData): Promise<string | null> {
  const user = await currentUser();
  if (!user || user.organization.kind !== "SHOP") return "Entra con tu cuenta de comercio.";
  const parsed = shipping.extend({ brandId: z.string() }).safeParse(Object.fromEntries(form));
  if (!parsed.success) return parsed.error.issues[0].message;
  const d = parsed.data;
  const card = await db.shareCard.findUnique({ where: { organizationId: d.brandId } });
  const docs = await readBusinessDocs(form, await missingDocs(user.organizationId, askOf(card)));
  if ("error" in docs) return docs.error;
  await saveBusinessDocs(user.organizationId, docs);

  // Guarda la dirección en el perfil para la próxima vez
  await db.organization.update({
    where: { id: user.organizationId },
    data: {
      state: d.state,
      city: d.city,
      address: d.address,
      neighborhood: d.neighborhood,
      postalCode: d.postalCode,
      interior: d.interior ?? user.organization.interior,
      phone: d.phone,
      instagram: d.socials ?? user.organization.instagram,
    },
  });
  const error = await createTrialRequest(d.brandId, user.organizationId, { name: user.name, email: user.email }, d);
  if (error) return error;
  revalidatePath("/panel");
  redirect("/panel?prueba=1");
}
