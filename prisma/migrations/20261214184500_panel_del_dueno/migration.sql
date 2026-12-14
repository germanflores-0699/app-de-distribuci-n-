-- CreateTable
CREATE TABLE "public"."AuditLog" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actorUserId" TEXT,
    "actorEmail" TEXT,
    "action" TEXT NOT NULL,
    "entity" TEXT NOT NULL,
    "entityId" TEXT,
    "orgId" TEXT,
    "orgId2" TEXT,
    "summary" TEXT NOT NULL DEFAULT '',
    "changes" JSONB,
    "ip" TEXT,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AuditLog_createdAt_idx" ON "public"."AuditLog"("createdAt");

-- CreateIndex
CREATE INDEX "AuditLog_entity_entityId_idx" ON "public"."AuditLog"("entity", "entityId");

-- CreateIndex
CREATE INDEX "AuditLog_orgId_createdAt_idx" ON "public"."AuditLog"("orgId", "createdAt");

-- CreateIndex
CREATE INDEX "AuditLog_orgId2_createdAt_idx" ON "public"."AuditLog"("orgId2", "createdAt");

-- CreateIndex
CREATE INDEX "AuditLog_actorUserId_createdAt_idx" ON "public"."AuditLog"("actorUserId", "createdAt");

-- CreateIndex
CREATE INDEX "InviteLink_organizationId_idx" ON "public"."InviteLink"("organizationId");

-- CreateIndex
CREATE INDEX "Organization_kind_createdAt_idx" ON "public"."Organization"("kind", "createdAt");

-- CreateIndex
CREATE INDEX "Organization_invitedById_idx" ON "public"."Organization"("invitedById");

-- CreateIndex
CREATE INDEX "Organization_rfc_idx" ON "public"."Organization"("rfc");

-- CreateIndex
CREATE INDEX "OutboundEmail_placeId_idx" ON "public"."OutboundEmail"("placeId");

-- CreateIndex
CREATE INDEX "Product_organizationId_idx" ON "public"."Product"("organizationId");

-- CreateIndex
CREATE INDEX "Product_categoryId_idx" ON "public"."Product"("categoryId");

-- CreateIndex
CREATE INDEX "Reorder_status_deliveredAt_idx" ON "public"."Reorder"("status", "deliveredAt");

-- CreateIndex
CREATE INDEX "Session_userId_idx" ON "public"."Session"("userId");

-- CreateIndex
CREATE INDEX "Session_expiresAt_idx" ON "public"."Session"("expiresAt");

-- CreateIndex
CREATE INDEX "TrialRequest_shopId_idx" ON "public"."TrialRequest"("shopId");

-- CreateIndex
CREATE INDEX "TrialRequest_createdAt_idx" ON "public"."TrialRequest"("createdAt");

-- CreateIndex
CREATE INDEX "UsageEvent_organizationId_createdAt_idx" ON "public"."UsageEvent"("organizationId", "createdAt");

-- CreateIndex
CREATE INDEX "User_organizationId_idx" ON "public"."User"("organizationId");

-- ── Reglas de integridad ────────────────────────────────────────────────────────────────
-- La base rechaza valores que la app nunca debería guardar (un estatus mal escrito, piezas
-- negativas, una comisión de 300%). Van como NOT VALID: aplican a todo lo nuevo o editado sin
-- revisar los renglones que ya existen, para que publicar nunca falle por datos viejos.
ALTER TABLE "public"."Organization"
  ADD CONSTRAINT "Organization_kind_check" CHECK ("kind" IN ('BRAND', 'SHOP')) NOT VALID,
  ADD CONSTRAINT "Organization_subscriptionStatus_check" CHECK ("subscriptionStatus" IN ('TRIAL', 'ACTIVE', 'PAST_DUE', 'CANCELED')) NOT VALID,
  ADD CONSTRAINT "Organization_personType_check" CHECK ("personType" IS NULL OR "personType" IN ('FISICA', 'MORAL')) NOT VALID,
  ADD CONSTRAINT "Organization_commissionPct_check" CHECK ("commissionPct" IS NULL OR ("commissionPct" >= 0 AND "commissionPct" <= 100)) NOT VALID;

ALTER TABLE "public"."User"
  ADD CONSTRAINT "User_email_lowercase_check" CHECK ("email" = lower("email")) NOT VALID;

ALTER TABLE "public"."Product"
  ADD CONSTRAINT "Product_priceMxn_check" CHECK ("priceMxn" IS NULL OR "priceMxn" >= 0) NOT VALID;

ALTER TABLE "public"."TrialOffer"
  ADD CONSTRAINT "TrialOffer_units_check" CHECK ("freeUnits" >= 0 AND "consignmentUnits" >= 0 AND ("packSize" IS NULL OR "packSize" > 0)) NOT VALID;

ALTER TABLE "public"."TrialRequest"
  ADD CONSTRAINT "TrialRequest_status_check" CHECK ("status" IN ('REQUESTED', 'APPROVED', 'SHIPPED', 'RECEIVED', 'REJECTED')) NOT VALID,
  ADD CONSTRAINT "TrialRequest_units_check" CHECK ("sentUnits" >= 0 AND ("soldUnits" IS NULL OR "soldUnits" >= 0)) NOT VALID;

ALTER TABLE "public"."Reorder"
  ADD CONSTRAINT "Reorder_status_check" CHECK ("status" IN ('REQUESTED', 'DELIVERED')) NOT VALID,
  ADD CONSTRAINT "Reorder_amounts_check" CHECK ("units" > 0 AND ("unitPriceMxn" IS NULL OR "unitPriceMxn" >= 0) AND ("totalMxn" IS NULL OR "totalMxn" >= 0) AND ("commissionMxn" IS NULL OR "commissionMxn" >= 0) AND ("commissionPct" IS NULL OR ("commissionPct" >= 0 AND "commissionPct" <= 100))) NOT VALID;

ALTER TABLE "public"."ContactRequest"
  ADD CONSTRAINT "ContactRequest_status_check" CHECK ("status" IN ('SENT', 'REPLIED', 'INTERESTED', 'DECLINED', 'OPTED_OUT')) NOT VALID;

-- ── La bitácora no se puede editar ni borrar ─────────────────────────────────────────────
CREATE OR REPLACE FUNCTION "public"."audit_log_is_append_only"() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'La bitácora (AuditLog) solo acepta renglones nuevos';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "AuditLog_append_only"
  BEFORE UPDATE OR DELETE ON "public"."AuditLog"
  FOR EACH ROW EXECUTE FUNCTION "public"."audit_log_is_append_only"();
