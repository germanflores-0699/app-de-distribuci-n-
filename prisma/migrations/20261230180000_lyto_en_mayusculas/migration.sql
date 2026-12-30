-- Germán pidió el nombre de su marca en mayúsculas (10 dic 2026): "lyto drink" -> "LYTO".
UPDATE "public"."Organization" SET "name" = 'LYTO' WHERE "kind" = 'BRAND' AND lower(trim("name")) = 'lyto drink';
