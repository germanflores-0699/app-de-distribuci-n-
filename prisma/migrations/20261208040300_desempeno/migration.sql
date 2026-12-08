-- CreateTable
CREATE TABLE "Reorder" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "trialId" TEXT NOT NULL,
    "units" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'REQUESTED',
    "note" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deliveredAt" DATETIME,
    CONSTRAINT "Reorder_trialId_fkey" FOREIGN KEY ("trialId") REFERENCES "TrialRequest" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_TrialRequest" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "brandId" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'REQUESTED',
    "sentUnits" INTEGER NOT NULL DEFAULT 0,
    "soldUnits" INTEGER,
    "soldReportedAt" DATETIME,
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
INSERT INTO "new_TrialRequest" ("address", "brandId", "brandNote", "city", "comments", "contactName", "createdAt", "email", "id", "neighborhood", "phone", "postalCode", "receivedAt", "shippedAt", "shopId", "socials", "state", "status", "updatedAt") SELECT "address", "brandId", "brandNote", "city", "comments", "contactName", "createdAt", "email", "id", "neighborhood", "phone", "postalCode", "receivedAt", "shippedAt", "shopId", "socials", "state", "status", "updatedAt" FROM "TrialRequest";
DROP TABLE "TrialRequest";
ALTER TABLE "new_TrialRequest" RENAME TO "TrialRequest";
CREATE INDEX "TrialRequest_brandId_status_idx" ON "TrialRequest"("brandId", "status");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "Reorder_trialId_idx" ON "Reorder"("trialId");
