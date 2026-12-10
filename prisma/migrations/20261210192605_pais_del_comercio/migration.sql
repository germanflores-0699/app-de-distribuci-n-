-- DropIndex
DROP INDEX "public"."Place_state_city_idx";

-- AlterTable
ALTER TABLE "public"."Place" ADD COLUMN     "country" TEXT NOT NULL DEFAULT 'MX';

-- CreateIndex
CREATE INDEX "Place_country_state_city_idx" ON "public"."Place"("country", "state", "city");
