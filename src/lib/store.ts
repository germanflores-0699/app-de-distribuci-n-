import type Stripe from "stripe";
import { db } from "@/lib/db";
import { stripeClient } from "@/lib/stripe";
import { commissionPctFor } from "@/lib/commission";

/**
 * Tienda de Mu9 con Stripe Connect.
 *
 * - Los productos se crean en Stripe a nivel PLATAFORMA (cuenta MU9-APP), no en la cuenta de la marca.
 *   La marca dueña queda en metadata.stripeAccountId (y en Mu9: Product.stripeProductId).
 * - Cada compra es un CARGO DIRECTO en la cuenta de la marca (Checkout creado con stripeAccount = acct_...):
 *   el cliente le paga a la marca y Mu9 se queda con su comisión (application_fee_amount = el % de la
 *   marca, 8% por defecto). Stripe le cobra sus tarifas a la marca y responde por pérdidas.
 */

type ProductForStripe = { id: string; name: string; description: string; priceMxn: number | null; stripeProductId: string | null; stripePriceId: string | null };

/** Publica (o actualiza el precio de) un producto de Mu9 en la tienda. Regresa null si todo bien, o el motivo. */
export async function publishToStore(product: ProductForStripe, brand: { id: string; stripeAccountId: string | null }): Promise<string | null> {
  if (!brand.stripeAccountId) return "Primero activa tus cobros con Stripe en Ventas y comisión.";
  if (!product.priceMxn || product.priceMxn <= 0) return "Ponle precio al producto para venderlo en la tienda.";
  const unitAmount = Math.round(product.priceMxn * 100); // centavos
  const client = stripeClient();

  if (!product.stripeProductId) {
    // Producto nuevo en Stripe, con su precio por defecto en pesos.
    const created = await client.products.create({
      name: product.name,
      description: product.description.slice(0, 500) || undefined,
      default_price_data: { unit_amount: unitAmount, currency: "mxn" },
      metadata: { mu9ProductId: product.id, mu9BrandId: brand.id, stripeAccountId: brand.stripeAccountId },
    });
    const priceId = typeof created.default_price === "string" ? created.default_price : (created.default_price?.id ?? null);
    await db.product.update({ where: { id: product.id }, data: { stripeProductId: created.id, stripePriceId: priceId, inStore: true } });
    return null;
  }

  // Ya existe: se actualizan nombre y descripción y, si cambió el precio, se crea uno nuevo
  // (en Stripe los precios no se editan) y se vuelve el precio por defecto.
  const current = product.stripePriceId ? await client.prices.retrieve(product.stripePriceId) : null;
  let priceId = product.stripePriceId;
  if (!current || current.unit_amount !== unitAmount || current.currency !== "mxn") {
    const price = await client.prices.create({ product: product.stripeProductId, unit_amount: unitAmount, currency: "mxn" });
    priceId = price.id;
  }
  await client.products.update(product.stripeProductId, {
    name: product.name,
    description: product.description.slice(0, 500) || undefined,
    default_price: priceId ?? undefined,
    active: true,
    metadata: { mu9ProductId: product.id, mu9BrandId: brand.id, stripeAccountId: brand.stripeAccountId },
  });
  await db.product.update({ where: { id: product.id }, data: { stripePriceId: priceId, inStore: true } });
  return null;
}

/** Quita el producto de la tienda (se archiva en Stripe; las compras pasadas no se tocan). */
export async function unpublishFromStore(stripeProductId: string): Promise<void> {
  await stripeClient().products.update(stripeProductId, { active: false });
}

export type StoreProduct = {
  stripeProductId: string;
  name: string;
  description: string | null;
  unitAmount: number; // centavos
  currency: string;
  stripeAccountId: string;
  mu9ProductId: string | null;
};

/** Todos los productos activos de la tienda, leídos de Stripe (con su precio por defecto). */
export async function listStoreProducts(): Promise<StoreProduct[]> {
  const out: StoreProduct[] = [];
  for await (const p of stripeClient().products.list({ active: true, limit: 100, expand: ["data.default_price"] })) {
    const price = p.default_price as Stripe.Price | null;
    if (!p.metadata?.stripeAccountId || !price || typeof price === "string" || price.unit_amount == null) continue; // solo productos de marcas
    out.push({
      stripeProductId: p.id,
      name: p.name,
      description: p.description,
      unitAmount: price.unit_amount,
      currency: price.currency,
      stripeAccountId: p.metadata.stripeAccountId,
      mu9ProductId: p.metadata.mu9ProductId ?? null,
    });
    if (out.length >= 300) break;
  }
  return out;
}

/**
 * Página de pago (Checkout hospedado) para comprar un producto de la tienda. Cargo directo: la sesión
 * se crea EN la cuenta de la marca y Mu9 se queda con su comisión (application fee).
 */
export async function storeCheckoutUrl(stripeProductId: string, quantity: number, successUrl: string, cancelUrl: string): Promise<string> {
  const client = stripeClient();
  const product = await client.products.retrieve(stripeProductId, { expand: ["default_price"] });
  const price = product.default_price as Stripe.Price | null;
  const destination = product.metadata?.stripeAccountId; // cuenta conectada de la marca
  if (!product.active || !price || typeof price === "string" || price.unit_amount == null || !destination) throw new Error("Producto no disponible");

  // La comisión es la de la marca en Mu9 (8% por defecto, o la que tenga pactada).
  const brand = await db.organization.findUnique({ where: { stripeAccountId: destination } });
  if (!brand) throw new Error("La marca de este producto ya no está en Mu9");
  const pct = commissionPctFor(brand);
  const total = price.unit_amount * quantity;
  const applicationFee = Math.round((total * pct) / 100);

  const session = await client.checkout.sessions.create({
    mode: "payment",
    locale: "es-419",
    line_items: [
      {
        quantity,
        price_data: {
          currency: price.currency,
          unit_amount: price.unit_amount,
          product_data: { name: product.name, ...(product.description ? { description: product.description } : {}) },
        },
      },
    ],
    payment_intent_data: {
      application_fee_amount: applicationFee, // comisión de Mu9, en centavos
      metadata: { mu9ProductId: product.metadata.mu9ProductId ?? "", mu9BrandId: brand.id },
    },
    metadata: { mu9ProductId: product.metadata.mu9ProductId ?? "", stripeProductId, mu9BrandId: brand.id },
    // La página de gracias necesita la cuenta para leer la sesión (vive en la cuenta de la marca).
    success_url: `${successUrl}${successUrl.includes("?") ? "&" : "?"}cuenta=${destination}&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: cancelUrl,
  }, { stripeAccount: destination }); // cargo directo: la sesión se crea en la cuenta conectada de la marca
  if (!session.url) throw new Error("Stripe no regresó la página de pago");
  return session.url;
}
