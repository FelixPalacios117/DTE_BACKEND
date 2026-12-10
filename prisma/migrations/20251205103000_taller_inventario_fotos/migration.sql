-- T6: stock en productos, líneas de orden y fotos de ingreso

ALTER TABLE "productos" ADD COLUMN "existencia" DECIMAL(12,4) NOT NULL DEFAULT 0;

ALTER TABLE "ordenes_ingreso" ADD COLUMN "stock_consumido_at" TIMESTAMP(3);

CREATE TABLE "orden_taller_lineas" (
    "id" TEXT NOT NULL,
    "orden_ingreso_id" TEXT NOT NULL,
    "producto_id" TEXT,
    "descripcion" TEXT NOT NULL,
    "cantidad" DECIMAL(12,4) NOT NULL DEFAULT 1,
    "precio_uni" DECIMAL(12,4) NOT NULL DEFAULT 0,
    "orden" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "orden_taller_lineas_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "orden_ingreso_fotos" (
    "id" TEXT NOT NULL,
    "orden_ingreso_id" TEXT NOT NULL,
    "storage_key" TEXT NOT NULL,
    "etiqueta" TEXT,
    "mime_type" TEXT NOT NULL,
    "tamano_bytes" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "orden_ingreso_fotos_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "orden_taller_lineas_orden_ingreso_id_idx" ON "orden_taller_lineas"("orden_ingreso_id");
CREATE INDEX "orden_ingreso_fotos_orden_ingreso_id_idx" ON "orden_ingreso_fotos"("orden_ingreso_id");

ALTER TABLE "orden_taller_lineas" ADD CONSTRAINT "orden_taller_lineas_orden_ingreso_id_fkey" FOREIGN KEY ("orden_ingreso_id") REFERENCES "ordenes_ingreso"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "orden_taller_lineas" ADD CONSTRAINT "orden_taller_lineas_producto_id_fkey" FOREIGN KEY ("producto_id") REFERENCES "productos"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "orden_ingreso_fotos" ADD CONSTRAINT "orden_ingreso_fotos_orden_ingreso_id_fkey" FOREIGN KEY ("orden_ingreso_id") REFERENCES "ordenes_ingreso"("id") ON DELETE CASCADE ON UPDATE CASCADE;