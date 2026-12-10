"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireBrand } from "@/lib/auth";
import { SCIAN_BY_SHOP_TYPE, STATE_CODES, countDenue, fetchDenuePage, shopTypesForScian } from "@/lib/denue";
import { SHOP_TYPES } from "@/lib/shop-types";
import { CHANNELS, addChannel, draftWhatsApp } from "@/lib/outreach";

const PAGE = 1000; // registros por consulta al INEGI
const PER_CLICK = 3000; // tope por clic, para que la página no tarde demasiado

/**
 * Trae comercios reales del DENUE del INEGI para un estado y tipo de comercio.
 * Sigue donde se quedó la vez anterior; cada clic trae hasta 3,000 más. El directorio es
 * compartido: lo que trae una marca lo pueden ver las demás.
 */
export async function importFromDenue(_: string | null, form: FormData): Promise<string | null> {
  const user = await requireBrand();
  const state = String(form.get("estado") ?? "");
  // "tipos" (varios, separados por coma) para la búsqueda automática; "tipo" para el botón.
  const shopTypes = String(form.get("tipos") ?? form.get("tipo") ?? "")
    .split(",")
    .filter((t) => SCIAN_BY_SHOP_TYPE[t]);
  const shopType = shopTypes[0] ?? "";
  const stateCode = STATE_CODES[state];
  const classes = [...new Set(shopTypes.flatMap((t) => SCIAN_BY_SHOP_TYPE[t]))];
  if (!stateCode || classes.length === 0) return "Elige un estado y un tipo de comercio.";
  if (!process.env.INEGI_DENUE_TOKEN) return "Falta la clave del INEGI. En cuanto se agregue, este botón trae los comercios.";

  let added = 0;
  let fetched = 0;
  try {
    for (const scian of classes) {
      let job = await db.directoryImport.upsert({
        where: { state_scian: { state, scian } },
        update: {},
        create: { state, scian, shopType: shopTypesForScian(scian)[0] ?? shopType },
      });
      if (job.total == null) {
        const total = await countDenue(stateCode, scian).catch(() => null);
        if (total != null) job = await db.directoryImport.update({ where: { id: job.id }, data: { total } });
      }
      while (!job.done && fetched < PER_CLICK) {
        const from = job.nextRecord;
        const { places, received } = await fetchDenuePage(stateCode, scian, from, from + PAGE - 1);
        fetched += received;
        const types = [...shopTypesForScian(scian)].join(",");
        if (places.length > 0) {
          const res = await db.place.createMany({
            data: places.map((p) => ({ ...p, source: "denue", state, types })),
            skipDuplicates: true,
          });
          added += res.count;
        }
        job = await db.directoryImport.update({
          where: { id: job.id },
          data: { nextRecord: from + received, done: received < PAGE },
        });
      }
      if (fetched >= PER_CLICK) break;
    }
  } catch (e) {
    return e instanceof Error ? e.message : "No se pudo consultar al INEGI.";
  } finally {
    await db.usageEvent.create({ data: { organizationId: user.organizationId, kind: "places_search" } });
    revalidatePath("/panel/prospectos");
  }
  const label = shopTypes.length > 1 ? "comercios donde encaja tu producto" : (SHOP_TYPES[shopType]?.toLowerCase() ?? "comercios");
  if (fetched === 0) return `Ya tienes todos los de ${label} en ${state} que tiene el INEGI.`;
  return `Listo: ${added.toLocaleString("es-MX")} comercios nuevos de ${label} en ${state}.`;
}

/**
 * La marca abrió WhatsApp, su correo o la red social para escribirle a un comercio.
 * Se anota por dónde y cuándo. El envío lo hace la marca; Mu9 no manda nada solo.
 */
export async function markContacted(placeId: string, productId: string | null, channel: string, message = ""): Promise<void> {
  const user = await requireBrand();
  if (!(CHANNELS as readonly string[]).includes(channel)) return;
  const org = user.organization;
  const [place, product, existing] = await Promise.all([
    db.place.findUnique({ where: { id: placeId } }),
    productId ? db.product.findFirst({ where: { id: productId, organizationId: org.id } }) : null,
    db.contactRequest.findUnique({ where: { brandId_placeId: { brandId: org.id, placeId } } }),
  ]);
  if (!place) return;
  const now = new Date();
  const text = String(message).slice(0, 4000);
  let contactId: string;
  if (existing) {
    contactId = existing.id;
    await db.contactRequest.update({
      where: { id: existing.id },
      data: { channels: addChannel(existing.channels, channel), lastContactAt: now, productId: existing.productId ?? product?.id ?? null },
    });
  } else {
    const created = await db.contactRequest.create({
      data: {
        brandId: org.id,
        placeId,
        productId: product?.id ?? null,
        message: text || draftWhatsApp({ brand: org.name, sender: user.name, product: product?.name, place: place.name, city: place.city }),
        channels: channel,
        lastContactAt: now,
      },
    });
    contactId = created.id;
  }
  await db.contactEvent.create({ data: { contactId, kind: "OPENED", channel, message: text } });
  await db.usageEvent.create({ data: { organizationId: org.id, kind: "message_sent" } });
  revalidatePath("/panel/prospectos");
  revalidatePath("/panel/contactos");
}

/** La marca anota qué respondió el comercio. OPTED_OUT = pidió no recibir más mensajes. */
export async function setProspectStatus(placeId: string, status: string): Promise<void> {
  const user = await requireBrand();
  if (!["SENT", "REPLIED", "INTERESTED", "DECLINED", "OPTED_OUT"].includes(status)) return;
  const org = user.organization;
  const place = await db.place.findUnique({ where: { id: placeId } });
  if (!place) return;
  const contact = await db.contactRequest.upsert({
    where: { brandId_placeId: { brandId: org.id, placeId } },
    update: { status, answeredAt: status === "SENT" ? null : new Date() },
    create: {
      brandId: org.id,
      placeId,
      message: draftWhatsApp({ brand: org.name, sender: user.name, place: place.name, city: place.city }),
      status,
      answeredAt: new Date(),
    },
  });
  await db.contactEvent.create({ data: { contactId: contact.id, kind: "STATUS", status } });
  revalidatePath("/panel/prospectos");
  revalidatePath("/panel/contactos");
}
