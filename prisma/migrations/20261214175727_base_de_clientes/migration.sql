-- CreateTable
CREATE TABLE "public"."Customer" (
    "id" TEXT NOT NULL,
    "brandId" TEXT NOT NULL,
    "shopId" TEXT,
    "placeId" TEXT,
    "source" TEXT NOT NULL DEFAULT 'MANUAL',
    "name" TEXT NOT NULL,
    "contactName" TEXT,
    "email" TEXT,
    "phone" TEXT,
    "city" TEXT,
    "state" TEXT,
    "notes" TEXT NOT NULL DEFAULT '',
    "stage" TEXT,
    "stripeCustomerId" TEXT,
    "paymentMethodId" TEXT,
    "cardBrand" TEXT,
    "cardLast4" TEXT,
    "cardExpMonth" INTEGER,
    "cardExpYear" INTEGER,
    "cardAddedAt" TIMESTAMP(3),
    "cardToken" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Customer_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Customer_stripeCustomerId_key" ON "public"."Customer"("stripeCustomerId");

-- CreateIndex
CREATE UNIQUE INDEX "Customer_cardToken_key" ON "public"."Customer"("cardToken");

-- CreateIndex
CREATE INDEX "Customer_brandId_createdAt_idx" ON "public"."Customer"("brandId", "createdAt");

-- CreateIndex
CREATE INDEX "Customer_shopId_idx" ON "public"."Customer"("shopId");

-- CreateIndex
CREATE INDEX "Customer_placeId_idx" ON "public"."Customer"("placeId");

-- CreateIndex
CREATE UNIQUE INDEX "Customer_brandId_shopId_key" ON "public"."Customer"("brandId", "shopId");

-- CreateIndex
CREATE UNIQUE INDEX "Customer_brandId_placeId_key" ON "public"."Customer"("brandId", "placeId");

-- AddForeignKey
ALTER TABLE "public"."Customer" ADD CONSTRAINT "Customer_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "public"."Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Customer" ADD CONSTRAINT "Customer_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "public"."Organization"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Customer" ADD CONSTRAINT "Customer_placeId_fkey" FOREIGN KEY ("placeId") REFERENCES "public"."Place"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Reglas como las del panel del dueño: valores válidos y nunca el número de tarjeta (solo 4 dígitos).
ALTER TABLE "public"."Customer"
  ADD CONSTRAINT "Customer_source_check" CHECK ("source" IN ('MANUAL', 'LINK', 'TRIAL', 'CONTACT')),
  ADD CONSTRAINT "Customer_stage_check" CHECK ("stage" IS NULL OR "stage" IN ('LEAD', 'ACTIVE', 'INACTIVE')),
  ADD CONSTRAINT "Customer_cardLast4_check" CHECK ("cardLast4" IS NULL OR "cardLast4" ~ '^[0-9]{4}$'),
  ADD CONSTRAINT "Customer_email_lowercase_check" CHECK ("email" IS NULL OR "email" = lower("email"));
