-- AlterTable
ALTER TABLE "public"."ContactRequest" ADD COLUMN     "channels" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "lastContactAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "public"."Place" ADD COLUMN     "activity" TEXT,
ADD COLUMN     "email" TEXT,
ADD COLUMN     "neighborhood" TEXT,
ADD COLUMN     "postalCode" TEXT,
ADD COLUMN     "size" TEXT;

-- CreateTable
CREATE TABLE "public"."DirectoryImport" (
    "id" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "shopType" TEXT NOT NULL,
    "scian" TEXT NOT NULL,
    "nextRecord" INTEGER NOT NULL DEFAULT 1,
    "total" INTEGER,
    "done" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DirectoryImport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."EmailAccount" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "fromName" TEXT NOT NULL,
    "fromEmail" TEXT NOT NULL,
    "smtpHost" TEXT NOT NULL,
    "smtpPort" INTEGER NOT NULL DEFAULT 465,
    "smtpUser" TEXT NOT NULL,
    "smtpPassword" TEXT NOT NULL,
    "dailyLimit" INTEGER NOT NULL DEFAULT 50,
    "verifiedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EmailAccount_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."OutboundEmail" (
    "id" TEXT NOT NULL,
    "brandId" TEXT NOT NULL,
    "placeId" TEXT NOT NULL,
    "to" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'SENT',
    "error" TEXT,
    "unsubscribeToken" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OutboundEmail_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DirectoryImport_state_scian_key" ON "public"."DirectoryImport"("state", "scian");

-- CreateIndex
CREATE UNIQUE INDEX "EmailAccount_organizationId_key" ON "public"."EmailAccount"("organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "OutboundEmail_unsubscribeToken_key" ON "public"."OutboundEmail"("unsubscribeToken");

-- CreateIndex
CREATE INDEX "OutboundEmail_brandId_createdAt_idx" ON "public"."OutboundEmail"("brandId", "createdAt");

-- CreateIndex
CREATE INDEX "Place_state_city_idx" ON "public"."Place"("state", "city");

-- AddForeignKey
ALTER TABLE "public"."EmailAccount" ADD CONSTRAINT "EmailAccount_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "public"."Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."OutboundEmail" ADD CONSTRAINT "OutboundEmail_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "public"."Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."OutboundEmail" ADD CONSTRAINT "OutboundEmail_placeId_fkey" FOREIGN KEY ("placeId") REFERENCES "public"."Place"("id") ON DELETE CASCADE ON UPDATE CASCADE;
