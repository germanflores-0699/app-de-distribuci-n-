-- CreateTable
CREATE TABLE "TrialOffer" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "organizationId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "details" TEXT NOT NULL DEFAULT '',
    "unit" TEXT NOT NULL DEFAULT 'PIECE',
    "packSize" INTEGER,
    "freeUnits" INTEGER NOT NULL DEFAULT 0,
    "consignmentUnits" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "TrialOffer_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "TrialRequest" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "brandId" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'REQUESTED',
    "contactName" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "neighborhood" TEXT NOT NULL,
    "postalCode" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "socials" TEXT,
    "comments" TEXT,
    "brandNote" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "shippedAt" DATETIME,
    "receivedAt" DATETIME,
    CONSTRAINT "TrialRequest_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "Organization" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "TrialRequest_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "Organization" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Organization" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "kind" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "city" TEXT,
    "state" TEXT,
    "country" TEXT NOT NULL DEFAULT 'MX',
    "lat" REAL,
    "lng" REAL,
    "address" TEXT,
    "neighborhood" TEXT,
    "postalCode" TEXT,
    "phone" TEXT,
    "website" TEXT,
    "instagram" TEXT,
    "shipsNationwide" BOOLEAN NOT NULL DEFAULT true,
    "shipStates" TEXT NOT NULL DEFAULT '',
    "subscriptionStatus" TEXT NOT NULL DEFAULT 'TRIAL',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "placeId" TEXT,
    "invitedById" TEXT,
    CONSTRAINT "Organization_placeId_fkey" FOREIGN KEY ("placeId") REFERENCES "Place" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Organization_invitedById_fkey" FOREIGN KEY ("invitedById") REFERENCES "Organization" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Organization" ("city", "country", "createdAt", "description", "id", "instagram", "invitedById", "kind", "lat", "lng", "name", "phone", "placeId", "slug", "state", "subscriptionStatus", "website") SELECT "city", "country", "createdAt", "description", "id", "instagram", "invitedById", "kind", "lat", "lng", "name", "phone", "placeId", "slug", "state", "subscriptionStatus", "website" FROM "Organization";
DROP TABLE "Organization";
ALTER TABLE "new_Organization" RENAME TO "Organization";
CREATE UNIQUE INDEX "Organization_slug_key" ON "Organization"("slug");
CREATE UNIQUE INDEX "Organization_placeId_key" ON "Organization"("placeId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "TrialOffer_organizationId_key" ON "TrialOffer"("organizationId");

-- CreateIndex
CREATE INDEX "TrialRequest_brandId_status_idx" ON "TrialRequest"("brandId", "status");
