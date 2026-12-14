-- CreateTable
CREATE TABLE "public"."BrandFollow" (
    "id" TEXT NOT NULL,
    "followerId" TEXT NOT NULL,
    "brandId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BrandFollow_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "BrandFollow_brandId_idx" ON "public"."BrandFollow"("brandId");

-- CreateIndex
CREATE UNIQUE INDEX "BrandFollow_followerId_brandId_key" ON "public"."BrandFollow"("followerId", "brandId");

-- AddForeignKey
ALTER TABLE "public"."BrandFollow" ADD CONSTRAINT "BrandFollow_followerId_fkey" FOREIGN KEY ("followerId") REFERENCES "public"."Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."BrandFollow" ADD CONSTRAINT "BrandFollow_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "public"."Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
