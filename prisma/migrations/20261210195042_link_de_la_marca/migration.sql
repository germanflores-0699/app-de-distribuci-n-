-- CreateTable
CREATE TABLE "public"."ShareCard" (
    "organizationId" TEXT NOT NULL,
    "title" TEXT NOT NULL DEFAULT '',
    "description" TEXT NOT NULL DEFAULT '',
    "image" BYTEA,
    "imageType" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ShareCard_pkey" PRIMARY KEY ("organizationId")
);

-- AddForeignKey
ALTER TABLE "public"."ShareCard" ADD CONSTRAINT "ShareCard_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "public"."Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
