-- CreateTable
CREATE TABLE "public"."ProductSwipe" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProductSwipe_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ProductSwipe_organizationId_kind_idx" ON "public"."ProductSwipe"("organizationId", "kind");

-- CreateIndex
CREATE UNIQUE INDEX "ProductSwipe_productId_organizationId_key" ON "public"."ProductSwipe"("productId", "organizationId");

-- AddForeignKey
ALTER TABLE "public"."ProductSwipe" ADD CONSTRAINT "ProductSwipe_productId_fkey" FOREIGN KEY ("productId") REFERENCES "public"."Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."ProductSwipe" ADD CONSTRAINT "ProductSwipe_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "public"."Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
