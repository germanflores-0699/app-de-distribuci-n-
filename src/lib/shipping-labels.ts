import type { ShippingLabel } from "@prisma/client";
import { db } from "./db";
import { stripeClient, stripeEnabled } from "./stripe";
import { locate } from "./geo";
import { CARRIERS, STAGES, currentStage, pointOf } from "./tracking";
import { EnviaError, cancel, enviaEnabled, enviaLive, generate, rate, track, type Shipment, type TrackRow } from "./envia";
import { LABEL_CARRIERS, buildShipment, cityIn, readStatus, shippingFeeMxn, type ParcelData, type PlaceData } from "./shipping";

/**
 * Guías de paquetería, de principio a fin:
 *   1. La marca prepara el paquete (AWAITING).  2. El comercio elige paquetería y paga con Stripe.
 *   3. Con el pago confirmado se compra la guía (BUYING → ACTIVE).  4. La marca imprime y el rastreo corre solo.
 * Si la guía no se puede comprar, o la marca la cancela, al comercio se le regresa su dinero.
 */

export type Quote = { carrier: string; carrierName: string; service: string; serviceName: string; estimate: string; costMxn: number; priceMxn: number };

export const carrierName = (c: string | null) => CARRIERS[c ?? ""]?.name ?? "Paquetería";
const money = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null;
};

/**
 * ¿Se pueden ofrecer guías? En real hace falta poder cobrar (Stripe) y enterarse del pago aunque el comercio
 * cierre la página (webhook). En el modo de prueba de Envia no se cobra, y solo lo ve el dueño de Mu9.
 */
export function labelsAvailable(owner: boolean): boolean {
  if (!enviaEnabled()) return false;
  return enviaLive() ? stripeEnabled() && Boolean(process.env.STRIPE_WEBHOOK_SECRET) : owner;
}

// ── Cotizar ──────────────────────────────────────────────────────────────────

/** "Estafeta Terrestre" → "Terrestre": el nombre de la paquetería ya va junto. */
const shortService = (service: string, name: string) => (service.toLowerCase().startsWith(`${name.toLowerCase()} `) ? service.slice(name.length + 1) : service);

async function quoteCarrier(s: Shipment, carrier: string): Promise<Quote[]> {
  const rows = await rate(s, LABEL_CARRIERS[carrier]);
  const seen = new Set<string>();
  return rows.flatMap((r) => {
    const cost = money(r.totalPrice);
    // La guía se compra con la primera tarifa de cada servicio, así que las repetidas no se muestran.
    // Las de entrega en sucursal (dropOff distinto de 0) piden elegir sucursal: todavía no se ofrecen.
    if (!r.service || !cost || (r.currency && r.currency !== "MXN") || seen.has(r.service)) return [];
    seen.add(r.service);
    if (r.dropOff) return [];
    return [{
      carrier, carrierName: carrierName(carrier), service: r.service, serviceName: shortService(r.serviceDescription || r.service, carrierName(carrier)), estimate: r.deliveryEstimate ?? "",
      costMxn: cost, priceMxn: Math.round((cost + shippingFeeMxn()) * 100) / 100,
    }];
  });
}

/** Precios de todas las paqueterías a la vez, del más barato al más caro. Si una falla, siguen las demás. */
export async function quoteAll(s: Shipment): Promise<{ quotes: Quote[]; error: string | null }> {
  const results = await Promise.allSettled(Object.keys(LABEL_CARRIERS).map((c) => quoteCarrier(s, c)));
  const quotes = results.flatMap((r) => (r.status === "fulfilled" ? r.value : [])).sort((a, b) => a.priceMxn - b.priceMxn);
  if (quotes.length) return { quotes, error: null };
  const failed = results.find((r) => r.status === "rejected");
  return { quotes, error: failed ? (failed.reason as Error).message : "Ninguna paquetería cubre esa ruta con ese paquete." };
}

async function shipmentOf(label: ShippingLabel): Promise<Shipment> {
  const trial = await db.trialRequest.findUniqueOrThrow({
    where: { id: label.trialId },
    include: { shop: { select: { name: true } }, brand: { select: { name: true, users: { select: { email: true }, take: 1, orderBy: { createdAt: "asc" } } } } },
  });
  const data = { origin: label.origin as PlaceData, destination: label.destination as PlaceData, parcel: label.parcel as ParcelData };
  return buildShipment(data, { name: trial.brand.name, email: trial.brand.users[0]?.email }, { name: trial.shop.name, email: trial.email });
}

const QUOTES_MS = 15 * 60_000;
const PRICE_CHANGED = "La tarifa cambió antes de hacer la guía.";

/** Tarifas para el comercio. Se guardan 15 minutos: la página es pública y no debe preguntar en cada visita. */
export async function currentQuotes(label: ShippingLabel): Promise<{ quotes: Quote[]; error: string | null }> {
  const saved = (label.quotes as Quote[] | null) ?? [];
  if (label.quotedAt && Date.now() - label.quotedAt.getTime() < QUOTES_MS) return { quotes: saved, error: saved.length ? null : "Ninguna paquetería dio precio. Intenta en unos minutos." };
  const [all, rejected] = await Promise.all([
    quoteAll(await shipmentOf(label)),
    db.shippingLabel.findMany({ where: { trialId: label.trialId, status: "FAILED", error: { not: PRICE_CHANGED } }, select: { carrier: true, service: true } }),
  ]);
  // Lo que la paquetería ya rechazó para esta prueba no se vuelve a ofrecer: se cobraría y devolvería otra vez.
  const quotes = all.quotes.filter((q) => !rejected.some((r) => r.carrier === q.carrier && r.service === q.service));
  const fresh = { quotes, error: all.error ?? (quotes.length ? null : "Ya no hay más opciones de paquetería para este paquete. Avísale a la marca.") };
  await db.shippingLabel.updateMany({ where: { id: label.id, status: "AWAITING" }, data: { quotes: fresh.quotes, quotedAt: new Date() } });
  return fresh;
}

// ── Pagar y comprar ──────────────────────────────────────────────────────────

/** Página de Stripe donde el comercio paga el envío que eligió. El precio sale de la base, nunca del navegador. */
export async function shippingCheckoutUrl(label: ShippingLabel, quote: Quote, email: string, base: string, code: string): Promise<string> {
  const session = await stripeClient().checkout.sessions.create({
    mode: "payment",
    locale: "es-419",
    allowed_payment_method_types: ["card"], // se confirma al momento; la tarifa cambia
    customer_email: email,
    line_items: [{
      quantity: 1,
      price_data: { currency: "mxn", unit_amount: Math.round(quote.priceMxn * 100), product_data: { name: `Envío de tu prueba · ${quote.carrierName} ${quote.serviceName}` } },
    }],
    expires_at: Math.floor(Date.now() / 1000) + 31 * 60, // lo mínimo que deja Stripe es 30 minutos
    success_url: `${base}/envio/${code}/listo?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${base}/envio/${code}`,
    metadata: { mu9LabelId: label.id, carrier: quote.carrier, service: quote.service, serviceName: quote.serviceName.slice(0, 200), costMxn: String(quote.costMxn) },
  });
  if (!session.url) throw new Error("Stripe no regresó la página de pago");
  return session.url;
}

/**
 * Con el pago confirmado por Stripe, compra la guía. La llaman el webhook y el regreso del comercio, a veces
 * los dos a la vez: solo el primero compra. Si el envío ya no espera pago, el dinero se regresa.
 */
export async function fulfillPaidLabel(sessionId: string): Promise<void> {
  if (!/^cs_[A-Za-z0-9_]+$/.test(sessionId)) return;
  const s = await stripeClient().checkout.sessions.retrieve(sessionId);
  const labelId = s.metadata?.mu9LabelId;
  const intent = typeof s.payment_intent === "string" ? s.payment_intent : s.payment_intent?.id;
  if (!labelId || !intent || s.mode !== "payment" || s.payment_status !== "paid") return;
  const claimed = await db.shippingLabel.updateMany({
    where: { id: labelId, status: "AWAITING" },
    data: {
      status: "BUYING", stripePaymentIntentId: intent, paidMxn: (s.amount_total ?? 0) / 100, paidAt: new Date(),
      carrier: s.metadata!.carrier, service: s.metadata!.service, serviceName: s.metadata!.serviceName, quotedMxn: Number(s.metadata!.costMxn),
    },
  });
  if (claimed.count) return purchase(labelId);
  // Aviso repetido del mismo pago: ya se atendió. Otro pago distinto para la misma guía: se regresa.
  const known = await db.shippingLabel.findUnique({ where: { stripePaymentIntentId: intent }, select: { id: true } });
  if (!known) await refundIntent(intent);
}

/** Modo de prueba: elige y compra sin pasar por Stripe. */
export async function buyTestLabel(label: ShippingLabel, quote: Quote): Promise<void> {
  if (enviaLive() || label.live) return;
  const claimed = await db.shippingLabel.updateMany({
    where: { id: label.id, status: "AWAITING" },
    data: { status: "BUYING", carrier: quote.carrier, service: quote.service, serviceName: quote.serviceName, quotedMxn: quote.costMxn },
  });
  if (claimed.count) await purchase(label.id);
}

async function purchase(labelId: string): Promise<void> {
  const label = await db.shippingLabel.findUniqueOrThrow({ where: { id: labelId }, include: { trial: { select: { status: true } } } });
  const { carrier, service } = label;
  try {
    if (label.trial.status !== "APPROVED") throw new EnviaError("La marca ya no tiene esta prueba por enviar.");
    if (label.live !== enviaLive() || !carrier || !service || !LABEL_CARRIERS[carrier]) throw new EnviaError("Esta guía ya no se puede comprar.");
    const shipment = await shipmentOf(label);
    // Vuelve a cotizar: si la tarifa subió más de 10% desde que pagó, mejor se le regresa y elige de nuevo.
    // Hasta aquí no se ha comprado nada, así que cualquier falla se puede deshacer.
    const quote = (await quoteCarrier(shipment, carrier).catch((e: Error) => { throw new EnviaError(e.message); })).find((q) => q.service === service);
    if (!quote || quote.costMxn > (label.quotedMxn ?? 0) * 1.1) throw new EnviaError(PRICE_CHANGED);
    const row = await generate(shipment, LABEL_CARRIERS[carrier], service, labelReference(label.id));
    const cost = row.currency && row.currency !== "MXN" ? null : money(row.totalPrice);
    await db.shippingLabel.update({
      where: { id: label.id },
      data: {
        status: "ACTIVE", trackingNumber: row.trackingNumber, shipmentId: row.shipmentId == null ? null : String(row.shipmentId),
        labelUrl: /^https:\/\//.test(row.label ?? "") ? row.label : null, costMxn: cost || quote.costMxn,
      },
    });
    await db.trialRequest.update({ where: { id: label.trialId }, data: { carrier, trackingNumber: row.trackingNumber } });
  } catch (e) {
    console.error("Envia: no se pudo comprar la guía", label.id, e);
    // Si no sabemos si se compró, queda apartada hasta que el dueño la busque en Envia.com (/admin/guias).
    if (!(e instanceof EnviaError) || e.uncertain) {
      await db.shippingLabel.updateMany({ where: { id: label.id, status: "BUYING" }, data: { status: "UNKNOWN", error: (e as Error).message.slice(0, 300) } });
      return;
    }
    await failAndReopen(label.id, e.message);
  }
}

/** Referencia que lleva la guía en Envia.com, para encontrarla. */
export const labelReference = (id: string) => `MU9-${id.slice(-8).toUpperCase()}`;

/** La guía no se compró: regresa el dinero y deja el mismo paquete listo para que el comercio elija otra vez. */
export async function failAndReopen(labelId: string, reason: string): Promise<void> {
  const { count } = await db.shippingLabel.updateMany({ where: { id: labelId, status: { in: ["BUYING", "UNKNOWN"] } }, data: { status: "FAILED", activeTrialId: null, error: reason.slice(0, 300) } });
  if (!count) return;
  await refundLabel(labelId);
  const l = await db.shippingLabel.findUniqueOrThrow({ where: { id: labelId }, include: { trial: { select: { status: true } } } });
  if (l.trial.status !== "APPROVED") return;
  await db.shippingLabel.create({
    data: { trialId: l.trialId, brandId: l.brandId, activeTrialId: l.trialId, live: l.live, origin: l.origin!, destination: l.destination!, parcel: l.parcel! },
  });
}

// ── Devoluciones y cancelación ───────────────────────────────────────────────

const refundIntent = (intent: string) =>
  stripeClient().refunds.create({ payment_intent: intent, metadata: { motivo: "envio" } }, { idempotencyKey: `mu9-envio-devolucion-${intent}` });

/** Regresa al comercio lo que pagó. Si Stripe falla queda pendiente en /admin/guias. */
export async function refundLabel(labelId: string): Promise<boolean> {
  const l = await db.shippingLabel.findUnique({ where: { id: labelId } });
  if (!l?.stripePaymentIntentId || l.refundedAt) return true;
  try {
    await refundIntent(l.stripePaymentIntentId);
    await db.shippingLabel.update({ where: { id: l.id }, data: { refundedAt: new Date() } });
    return true;
  } catch (e) {
    console.error("Stripe: no se pudo regresar el envío", l.id, e);
    return false;
  }
}

/** La marca se arrepiente antes de que el comercio pague (o mandó la prueba por su cuenta). */
export async function withdrawLabel(trialId: string): Promise<void> {
  await db.shippingLabel.updateMany({ where: { activeTrialId: trialId, status: "AWAITING" }, data: { status: "CANCELED", activeTrialId: null } });
}

/** Cancela una guía comprada que todavía no se usa y le regresa su dinero al comercio. Devuelve qué falló, o null. */
export async function cancelLabel(labelId: string, brandId: string): Promise<string | null> {
  const label = await db.shippingLabel.findFirst({ where: { id: labelId, brandId, status: "ACTIVE" }, include: { trial: true } });
  if (!label?.trackingNumber || !label.carrier || label.trial.status !== "APPROVED") return "Esta guía ya no se puede cancelar.";
  if (label.live !== enviaLive()) return "Esta guía es de otro ambiente de Envia.com.";
  const claimed = await db.shippingLabel.updateMany({ where: { id: label.id, status: "ACTIVE" }, data: { status: "CANCELING" } });
  if (!claimed.count) return "Esta guía ya se está cancelando.";
  let returned: boolean;
  try {
    returned = Number((await cancel(LABEL_CARRIERS[label.carrier], label.trackingNumber)).balanceReturned) === 1;
  } catch (e) {
    console.error("Envia: no se pudo cancelar", label.id, e);
    await db.shippingLabel.updateMany({ where: { id: label.id, status: "CANCELING" }, data: { status: "ACTIVE" } });
    return "La paquetería no dejó cancelar la guía. Si ya la escanearon, no se puede.";
  }
  const refunded = await closeCanceled(label, returned);
  return refunded ? null : "La guía se canceló. La devolución al comercio quedó pendiente y Mu9 la está revisando.";
}

/** Si la paquetería no regresó el saldo, la devolución al comercio la decide el dueño en /admin/guias. */
async function closeCanceled(label: ShippingLabel, balanceReturned: boolean): Promise<boolean> {
  await db.shippingLabel.update({
    where: { id: label.id },
    data: { status: "CANCELED", activeTrialId: null, issue: null, error: balanceReturned ? null : "La paquetería no regresó el saldo." },
  });
  await db.trialRequest.updateMany({
    where: { id: label.trialId, status: "APPROVED", trackingNumber: label.trackingNumber },
    data: { carrier: null, trackingNumber: null },
  });
  return label.stripePaymentIntentId ? balanceReturned && (await refundLabel(label.id)) : true;
}

// ── Rastreo automático ───────────────────────────────────────────────────────

/** Pasa al rastreo de Mu9 lo que dice la paquetería de una guía. */
export async function applyTracking(labelId: string, row: Pick<TrackRow, "status" | "eventHistory">): Promise<void> {
  const label = await db.shippingLabel.findUnique({
    where: { id: labelId },
    include: { trial: { include: { brand: true, events: true } } },
  });
  if (!label || label.status !== "ACTIVE") return;
  const last = row.eventHistory?.at(-1);
  const syncKey = [row.status, last?.date, last?.event, last?.location].map((x) => x ?? "").join("|").slice(0, 400);
  if (syncKey === label.syncKey) return;
  const { stage, issue, canceled } = readStatus(row.status);
  // Solo uno anota cada movimiento, aunque lleguen a la vez el aviso y alguien que abre el rastreo.
  const claimed = await db.shippingLabel.updateMany({
    where: { id: label.id, status: "ACTIVE", syncKey: label.syncKey },
    data: { syncKey, carrierStatus: row.status, issue: issue ?? null },
  });
  if (!claimed.count) return;
  if (canceled) {
    await closeCanceled(label, true);
    return;
  }

  const trial = label.trial;
  const now = currentStage(trial.status, trial.events);
  if (!stage || !now || now === "DELIVERED") return;
  const delivered = stage === "DELIVERED";
  // El rastreo no retrocede: un aviso viejo o un problema se anota en la etapa en la que ya va.
  const at = STAGES[Math.max(STAGES.indexOf(stage), STAGES.indexOf(now))];

  if (trial.status === "APPROVED") {
    const moved = await db.trialRequest.updateMany({ where: { id: trial.id, status: "APPROVED" }, data: { status: "SHIPPED", shippedAt: new Date() } });
    if (moved.count) {
      const brand = trial.brand;
      await db.shipmentEvent.create({
        data: { trialId: trial.id, stage: "SHIPPED", city: brand.city, state: brand.state, ...pointOf(brand), note: `${carrierName(label.carrier)} recogió el paquete` },
      });
    }
  }
  if (delivered) {
    const moved = await db.trialRequest.updateMany({ where: { id: trial.id, status: "SHIPPED" }, data: { status: "RECEIVED", receivedAt: new Date() } });
    if (!moved.count) return;
  } else if (at === "SHIPPED") return;

  const seen = [last?.description || last?.event, last?.location].filter(Boolean).join(" · ");
  const where =
    delivered || at === "OUT_FOR_DELIVERY"
      ? { city: trial.city, state: trial.state, ...locate(trial.city, trial.state) }
      : cityIn(last?.location);
  await db.shipmentEvent.create({
    data: { trialId: trial.id, stage: at, ...(where ?? {}), note: (issue ?? (seen ? `${carrierName(label.carrier)}: ${seen}` : "")).slice(0, 200) || null },
  });
}

const REFRESH_MS = 30 * 60_000;

/**
 * Pregunta a la paquetería por estas guías, a lo mucho cada 30 minutos por guía. Se llama al abrir el
 * rastreo; con el webhook puesto, los cambios llegan solos y esto queda de respaldo.
 */
export async function refreshLabels(where: { trialId: string } | { brandId: string }, force = false): Promise<void> {
  if (!enviaEnabled()) return;
  try {
    const stale = force ? {} : { OR: [{ syncedAt: null }, { syncedAt: { lt: new Date(Date.now() - REFRESH_MS) } }] };
    const labels = await db.shippingLabel.findMany({
      where: { ...where, ...stale, status: "ACTIVE", live: enviaLive(), trackingNumber: { not: null }, trial: { status: { in: ["APPROVED", "SHIPPED"] } } },
      select: { id: true, trackingNumber: true },
      orderBy: { syncedAt: { sort: "asc", nulls: "first" } },
      take: 20,
    });
    if (!labels.length) return;
    await db.shippingLabel.updateMany({ where: { id: { in: labels.map((l) => l.id) } }, data: { syncedAt: new Date() } });
    const rows = await track(labels.map((l) => l.trackingNumber!));
    for (const l of labels) {
      const row = rows.find((r) => r.trackingNumber === l.trackingNumber);
      if (row?.status) await applyTracking(l.id, row);
    }
  } catch (e) {
    console.error("Envia: no se pudo actualizar el rastreo", e);
  }
}
