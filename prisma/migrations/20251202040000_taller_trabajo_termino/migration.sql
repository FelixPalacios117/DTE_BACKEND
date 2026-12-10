-- Campos de cierre de orden y vínculo opcional a factura DTE (solo PostgreSQL proyecto DTE)
ALTER TABLE "ordenes_ingreso" ADD COLUMN IF NOT EXISTS "trabajo_solicitado" TEXT;
ALTER TABLE "ordenes_ingreso" ADD COLUMN IF NOT EXISTS "trabajo_realizado" TEXT;
ALTER TABLE "ordenes_ingreso" ADD COLUMN IF NOT EXISTS "fecha_termino" TIMESTAMP(3);
ALTER TABLE "ordenes_ingreso" ADD COLUMN IF NOT EXISTS "factura_dte_id" TEXT;

UPDATE "ordenes_ingreso"
SET "trabajo_solicitado" = "motivo_ingreso"
WHERE "trabajo_solicitado" IS NULL
  AND "motivo_ingreso" IS NOT NULL
  AND TRIM("motivo_ingreso") <> '';