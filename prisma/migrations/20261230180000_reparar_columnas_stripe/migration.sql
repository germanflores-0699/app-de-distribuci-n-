-- Reparación: la vista previa del PR 17 aplicó en la base compartida una versión anterior de
-- 20261218160000_cobro_marcas_stripe (con "stripeCustomerId" y sin las columnas de la tienda).
-- Después ese archivo cambió y Prisma ya no lo volvió a correr, así que faltan columnas.
-- Todo aquí es idempotente: en una base que ya está bien no cambia nada.

ALTER TABLE "public"."Organization" ADD COLUMN IF NOT EXISTS "stripeAccountId" TEXT;
ALTER TABLE "public"."Organization" ADD COLUMN IF NOT EXISTS "stripeSubscriptionId" TEXT;
ALTER TABLE "public"."Organization" ADD COLUMN IF NOT EXISTS "subscriptionCancelAt" TIMESTAMP(3);
ALTER TABLE "public"."Organization" ADD COLUMN IF NOT EXISTS "subscriptionPeriodEnd" TIMESTAMP(3);
DROP INDEX IF EXISTS "public"."Organization_stripeCustomerId_key";
ALTER TABLE "public"."Organization" DROP COLUMN IF EXISTS "stripeCustomerId";

ALTER TABLE "public"."Reorder" ADD COLUMN IF NOT EXISTS "billedAt" TIMESTAMP(3);
ALTER TABLE "public"."Reorder" ADD COLUMN IF NOT EXISTS "stripeInvoiceItemId" TEXT;

ALTER TABLE "public"."Product" ADD COLUMN IF NOT EXISTS "inStore" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "public"."Product" ADD COLUMN IF NOT EXISTS "stripePriceId" TEXT;
ALTER TABLE "public"."Product" ADD COLUMN IF NOT EXISTS "stripeProductId" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "Product_stripeProductId_key" ON "public"."Product"("stripeProductId");
CREATE UNIQUE INDEX IF NOT EXISTS "Organization_stripeAccountId_key" ON "public"."Organization"("stripeAccountId");
CREATE UNIQUE INDEX IF NOT EXISTS "Organization_stripeSubscriptionId_key" ON "public"."Organization"("stripeSubscriptionId");
CREATE UNIQUE INDEX IF NOT EXISTS "Reorder_stripeInvoiceItemId_key" ON "public"."Reorder"("stripeInvoiceItemId");
