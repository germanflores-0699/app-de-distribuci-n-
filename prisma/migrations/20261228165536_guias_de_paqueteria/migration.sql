-- CreateTable
CREATE TABLE "public"."ShippingLabel" (
    "id" TEXT NOT NULL,
    "trialId" TEXT NOT NULL,
    "brandId" TEXT NOT NULL,
    "activeTrialId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'AWAITING',
    "live" BOOLEAN NOT NULL,
    "origin" JSONB NOT NULL,
    "destination" JSONB NOT NULL,
    "parcel" JSONB NOT NULL,
    "quotes" JSONB,
    "quotedAt" TIMESTAMP(3),
    "carrier" TEXT,
    "service" TEXT,
    "serviceName" TEXT,
    "quotedMxn" DOUBLE PRECISION,
    "costMxn" DOUBLE PRECISION,
    "shipmentId" TEXT,
    "trackingNumber" TEXT,
    "labelUrl" TEXT,
    "carrierStatus" TEXT,
    "syncKey" TEXT,
    "syncedAt" TIMESTAMP(3),
    "issue" TEXT,
    "error" TEXT,
    "paidMxn" DOUBLE PRECISION,
    "paidAt" TIMESTAMP(3),
    "stripePaymentIntentId" TEXT,
    "refundedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ShippingLabel_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ShippingLabel_activeTrialId_key" ON "public"."ShippingLabel"("activeTrialId");

-- CreateIndex
CREATE UNIQUE INDEX "ShippingLabel_stripePaymentIntentId_key" ON "public"."ShippingLabel"("stripePaymentIntentId");

-- CreateIndex
CREATE INDEX "ShippingLabel_brandId_createdAt_idx" ON "public"."ShippingLabel"("brandId", "createdAt");

-- CreateIndex
CREATE INDEX "ShippingLabel_trialId_idx" ON "public"."ShippingLabel"("trialId");

-- CreateIndex
CREATE INDEX "ShippingLabel_trackingNumber_idx" ON "public"."ShippingLabel"("trackingNumber");

-- AddForeignKey
ALTER TABLE "public"."ShippingLabel" ADD CONSTRAINT "ShippingLabel_trialId_fkey" FOREIGN KEY ("trialId") REFERENCES "public"."TrialRequest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."ShippingLabel" ADD CONSTRAINT "ShippingLabel_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "public"."Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Reglas: estatus válidos, montos no negativos y una guía pagada siempre dice qué se eligió
ALTER TABLE "public"."ShippingLabel"
  ADD CONSTRAINT "ShippingLabel_status_check" CHECK ("status" IN ('AWAITING', 'BUYING', 'ACTIVE', 'CANCELING', 'CANCELED', 'FAILED', 'UNKNOWN')),
  ADD CONSTRAINT "ShippingLabel_montos_check" CHECK (("quotedMxn" IS NULL OR "quotedMxn" >= 0) AND ("costMxn" IS NULL OR "costMxn" >= 0) AND ("paidMxn" IS NULL OR "paidMxn" >= 0)),
  ADD CONSTRAINT "ShippingLabel_carrier_check" CHECK ("status" NOT IN ('BUYING', 'ACTIVE') OR "carrier" IS NOT NULL);
