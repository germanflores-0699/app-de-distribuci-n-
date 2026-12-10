-- AlterTable
ALTER TABLE "public"."Organization" ADD COLUMN     "cfdiUse" TEXT,
ADD COLUMN     "interior" TEXT,
ADD COLUMN     "legalName" TEXT,
ADD COLUMN     "personType" TEXT,
ADD COLUMN     "rfc" TEXT,
ADD COLUMN     "taxPostalCode" TEXT,
ADD COLUMN     "taxRegime" TEXT;

-- AlterTable
ALTER TABLE "public"."ShareCard" ADD COLUMN     "askFiscal" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "askPhotos" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "notifyEmail" TEXT,
ADD COLUMN     "notifyInstagram" TEXT,
ADD COLUMN     "notifyWhatsApp" TEXT;

-- CreateTable
CREATE TABLE "public"."BusinessFile" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "data" BYTEA NOT NULL,
    "type" TEXT NOT NULL,
    "name" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BusinessFile_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "BusinessFile_organizationId_kind_key" ON "public"."BusinessFile"("organizationId", "kind");

-- AddForeignKey
ALTER TABLE "public"."BusinessFile" ADD CONSTRAINT "BusinessFile_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "public"."Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
