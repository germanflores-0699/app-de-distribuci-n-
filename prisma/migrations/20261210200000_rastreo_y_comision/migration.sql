-- Rastreo de envíos y comisión por recompra.
-- Escrita para poder correr aunque una versión anterior ya se haya aplicado (IF NOT EXISTS).

ALTER TABLE "public"."Organization" ADD COLUMN IF NOT EXISTS "commissionPct" DOUBLE PRECISION;

ALTER TABLE "public"."Reorder" ADD COLUMN IF NOT EXISTS "commissionMxn" DOUBLE PRECISION,
ADD COLUMN IF NOT EXISTS "commissionPct" DOUBLE PRECISION,
ADD COLUMN IF NOT EXISTS "totalMxn" DOUBLE PRECISION,
ADD COLUMN IF NOT EXISTS "unitPriceMxn" DOUBLE PRECISION;

ALTER TABLE "public"."TrialRequest" ADD COLUMN IF NOT EXISTS "carrier" TEXT,
ADD COLUMN IF NOT EXISTS "trackingCode" TEXT,
ADD COLUMN IF NOT EXISTS "trackingNumber" TEXT;

CREATE TABLE IF NOT EXISTS "public"."ShipmentEvent" (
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

CREATE INDEX IF NOT EXISTS "ShipmentEvent_trialId_createdAt_idx" ON "public"."ShipmentEvent"("trialId", "createdAt");

-- Código de rastreo para las pruebas que ya existían
UPDATE "public"."TrialRequest" SET "trackingCode" = 'c' || substr(md5(random()::text || "id"), 1, 24) WHERE "trackingCode" IS NULL;
ALTER TABLE "public"."TrialRequest" ALTER COLUMN "trackingCode" SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "TrialRequest_trackingCode_key" ON "public"."TrialRequest"("trackingCode");

DO $$ BEGIN
  ALTER TABLE "public"."ShipmentEvent" ADD CONSTRAINT "ShipmentEvent_trialId_fkey" FOREIGN KEY ("trialId") REFERENCES "public"."TrialRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
