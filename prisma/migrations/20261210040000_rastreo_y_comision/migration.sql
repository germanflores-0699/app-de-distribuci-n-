-- AlterTable
ALTER TABLE "public"."Organization" ADD COLUMN     "commissionPct" DOUBLE PRECISION;

-- AlterTable
ALTER TABLE "public"."Reorder" ADD COLUMN     "commissionMxn" DOUBLE PRECISION,
ADD COLUMN     "commissionPct" DOUBLE PRECISION,
ADD COLUMN     "totalMxn" DOUBLE PRECISION,
ADD COLUMN     "unitPriceMxn" DOUBLE PRECISION;

-- AlterTable
ALTER TABLE "public"."TrialRequest" ADD COLUMN     "carrier" TEXT,
ADD COLUMN     "trackingCode" TEXT,
ADD COLUMN     "trackingNumber" TEXT;

-- CreateTable
CREATE TABLE "public"."ShipmentEvent" (
    "id" TEXT NOT NULL,
    "trialId" TEXT NOT NULL,
    "stage" TEXT NOT NULL,
    "city" TEXT,
    "state" TEXT,
    "lat" DOUBLE PRECISION,
    "lng" DOUBLE PRECISION,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ShipmentEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ShipmentEvent_trialId_createdAt_idx" ON "public"."ShipmentEvent"("trialId", "createdAt");

-- Código de rastreo para las pruebas que ya existían
UPDATE "public"."TrialRequest" SET "trackingCode" = 'c' || substr(md5(random()::text || "id"), 1, 24) WHERE "trackingCode" IS NULL;
ALTER TABLE "public"."TrialRequest" ALTER COLUMN "trackingCode" SET NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "TrialRequest_trackingCode_key" ON "public"."TrialRequest"("trackingCode");

-- AddForeignKey
ALTER TABLE "public"."ShipmentEvent" ADD CONSTRAINT "ShipmentEvent_trialId_fkey" FOREIGN KEY ("trialId") REFERENCES "public"."TrialRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

