"use server";

import { redirect } from "next/navigation";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { db } from "@/lib/db";
import { CITIES } from "@/lib/geo";
import { createSession, hashPassword } from "@/lib/session";
import { slugify } from "@/lib/text";

const schema = z.object({
  token: z.string(),
  orgName: z.string().trim().min(2, "Escribe el nombre de tu marca o comercio."),
  description: z.string().trim().max(500).optional(),
  city: z.enum(Object.keys(CITIES) as [string, ...string[]], { message: "Elige una ciudad." }),
  placeId: z.string().optional(),
  shopType: z.string().optional(),
  name: z.string().trim().min(2, "Escribe tu nombre."),
  email: z.string().trim().toLowerCase().email("Correo no válido."),
  password: z.string().min(8, "La contraseña necesita al menos 8 caracteres."),
});

async function uniqueSlug(name: string) {
  const base = slugify(name) || "empresa";
  let slug = base;
  while (await db.organization.findUnique({ where: { slug } })) {
    slug = `${base}-${randomBytes(2).toString("hex")}`;
  }
  return slug;
}

export async function register(_: string | null, form: FormData): Promise<string | null> {
  const parsed = schema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return parsed.error.issues[0].message;
  const d = parsed.data;

  const invite = await db.inviteLink.findUnique({ where: { token: d.token } });
  if (!invite) return "Este link de registro no existe.";
  if (await db.user.findUnique({ where: { email: d.email } })) return "Ya hay una cuenta con ese correo.";

  const center = CITIES[d.city];
  let placeId: string | undefined;
  let lat = center.lat;
  let lng = center.lng;

  if (invite.kind === "SHOP") {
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
          city: d.city,
          state: center.state,
          lat,
          lng,
          types: d.shopType || "convenience_store",
        },
      });
      placeId = place.id;
    }
  }

  const org = await db.organization.create({
    data: {
      kind: invite.kind,
      name: d.orgName,
      slug: await uniqueSlug(d.orgName),
      description: d.description || null,
      city: d.city,
      state: center.state,
      lat,
      lng,
      placeId,
      invitedById: invite.organizationId,
      users: { create: { email: d.email, name: d.name, passwordHash: hashPassword(d.password) } },
      // Cada marca nace con su propio link para invitar comercios
      inviteLinks:
        invite.kind === "BRAND"
          ? { create: { token: randomBytes(6).toString("hex"), kind: "SHOP" } }
          : undefined,
    },
    include: { users: true },
  });
  await db.inviteLink.update({ where: { id: invite.id }, data: { uses: { increment: 1 } } });
  await createSession(org.users[0].id);
  redirect("/panel");
}
