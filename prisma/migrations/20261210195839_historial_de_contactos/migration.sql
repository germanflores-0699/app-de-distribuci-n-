-- CreateTable
CREATE TABLE "public"."ContactEvent" (
    "id" TEXT NOT NULL,
    "contactId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "channel" TEXT NOT NULL DEFAULT '',
    "status" TEXT,
    "by" TEXT NOT NULL DEFAULT 'BRAND',
    "subject" TEXT,
    "message" TEXT NOT NULL DEFAULT '',
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ContactEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ContactEvent_contactId_createdAt_idx" ON "public"."ContactEvent"("contactId", "createdAt");

-- AddForeignKey
ALTER TABLE "public"."ContactEvent" ADD CONSTRAINT "ContactEvent_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "public"."ContactRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Historial inicial con lo que ya había
INSERT INTO "public"."ContactEvent" ("id", "contactId", "kind", "channel", "by", "subject", "message", "error", "createdAt")
SELECT gen_random_uuid()::text, c."id", CASE WHEN o."status" = 'SENT' THEN 'SENT' ELSE 'FAILED' END, 'email', 'SYSTEM', o."subject", o."body", o."error", o."createdAt"
FROM "public"."OutboundEmail" o
JOIN "public"."ContactRequest" c ON c."brandId" = o."brandId" AND c."placeId" = o."placeId";

INSERT INTO "public"."ContactEvent" ("id", "contactId", "kind", "channel", "by", "message", "createdAt")
SELECT gen_random_uuid()::text, c."id", 'OPENED', ch, 'BRAND', c."message", COALESCE(c."lastContactAt", c."createdAt")
FROM "public"."ContactRequest" c, unnest(string_to_array(c."channels", ',')) AS ch
WHERE ch <> '' AND NOT (ch = 'email' AND EXISTS (
  SELECT 1 FROM "public"."OutboundEmail" o WHERE o."brandId" = c."brandId" AND o."placeId" = c."placeId"));

INSERT INTO "public"."ContactEvent" ("id", "contactId", "kind", "channel", "by", "message", "createdAt")
SELECT gen_random_uuid()::text, c."id", 'IN_APP', 'app', 'BRAND', c."message", c."createdAt"
FROM "public"."ContactRequest" c
WHERE c."channels" = '';

INSERT INTO "public"."ContactEvent" ("id", "contactId", "kind", "status", "by", "createdAt")
SELECT gen_random_uuid()::text, c."id", 'STATUS', c."status", CASE WHEN c."status" = 'OPTED_OUT' THEN 'SYSTEM' ELSE 'BRAND' END, COALESCE(c."answeredAt", c."createdAt")
FROM "public"."ContactRequest" c
WHERE c."status" <> 'SENT';
