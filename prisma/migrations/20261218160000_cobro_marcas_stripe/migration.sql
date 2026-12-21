-- AlterTable
ALTER TABLE "public"."Organization" ADD COLUMN     "stripeAccountId" TEXT,
ADD COLUMN     "stripeSubscriptionId" TEXT,
ADD COLUMN     "subscriptionCancelAt" TIMESTAMP(3),
ADD COLUMN     "subscriptionPeriodEnd" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "public"."Reorder" ADD COLUMN     "billedAt" TIMESTAMP(3),
ADD COLUMN     "stripeInvoiceItemId" TEXT;

-- AlterTable
ALTER TABLE "public"."Product" ADD COLUMN     "inStore" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "stripePriceId" TEXT,
ADD COLUMN     "stripeProductId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Product_stripeProductId_key" ON "public"."Product"("stripeProductId");

-- CreateIndex
CREATE UNIQUE INDEX "Organization_stripeAccountId_key" ON "public"."Organization"("stripeAccountId");

-- CreateIndex
CREATE UNIQUE INDEX "Organization_stripeSubscriptionId_key" ON "public"."Organization"("stripeSubscriptionId");

-- CreateIndex
CREATE UNIQUE INDEX "Reorder_stripeInvoiceItemId_key" ON "public"."Reorder"("stripeInvoiceItemId");
