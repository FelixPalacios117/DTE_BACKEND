-- Citas sin ingreso: fecha_ingreso opcional; descuento en líneas de taller

ALTER TABLE "ordenes_ingreso" ALTER COLUMN "fecha_ingreso" DROP NOT NULL;
ALTER TABLE "ordenes_ingreso" ALTER COLUMN "fecha_ingreso" DROP DEFAULT;

ALTER TABLE "orden_taller_lineas" ADD COLUMN "descuento" DECIMAL(12,4) NOT NULL DEFAULT 0;