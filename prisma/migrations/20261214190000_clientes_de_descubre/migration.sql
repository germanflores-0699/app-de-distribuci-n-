-- Los negocios que dan "me interesa" en Descubre también entran a la base de clientes de la marca.
ALTER TABLE "public"."Customer" DROP CONSTRAINT "Customer_source_check";
ALTER TABLE "public"."Customer"
  ADD CONSTRAINT "Customer_source_check" CHECK ("source" IN ('MANUAL', 'LINK', 'TRIAL', 'CONTACT', 'DESCUBRE'));
