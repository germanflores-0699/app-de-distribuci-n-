-- AlterTable
ALTER TABLE "public"."Organization" ADD COLUMN     "stripeCustomerId" TEXT,
ADD COLUMN     "stripeSubscriptionId" TEXT,
ADD COLUMN     "subscriptionCancelAt" TIMESTAMP(3),
ADD COLUMN     "subscriptionPeriodEnd" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "public"."Reorder" ADD COLUMN     "billedAt" TIMESTAMP(3),
ADD COLUMN     "stripeInvoiceItemId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Organization_stripeCustomerId_key" ON "public"."Organization"("stripeCustomerId");

-- CreateIndex
CREATE UNIQUE INDEX "Organization_stripeSubscriptionId_key" ON "public"."Organization"("stripeSubscriptionId");

-- CreateIndex
CREATE UNIQUE INDEX "Reorder_stripeInvoiceItemId_key" ON "public"."Reorder"("stripeInvoiceItemId");
