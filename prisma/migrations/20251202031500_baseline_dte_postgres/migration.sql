-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "Role" AS ENUM ('ADMIN', 'OPERADOR');

-- CreateEnum
CREATE TYPE "EstadoOrdenTaller" AS ENUM ('CITA', 'EN_TALLER', 'LISTO', 'DESPACHADO', 'CANCELADO');

-- CreateTable
CREATE TABLE "organizations" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "organizations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT,
    "password_hash" TEXT NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'OPERADOR',
    "status" TEXT NOT NULL DEFAULT 'ACTIVO',
    "refresh_token" TEXT,
    "organization_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "emisores" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "nit" TEXT NOT NULL,
    "nrc" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "nombre_comercial" TEXT,
    "telefono" TEXT NOT NULL,
    "correo" TEXT NOT NULL,
    "cod_actividad" TEXT NOT NULL,
    "desc_actividad" TEXT NOT NULL,
    "tipo_establecimiento" TEXT NOT NULL DEFAULT '01',
    "ambiente" TEXT NOT NULL DEFAULT '00',
    "direccion_departamento" TEXT NOT NULL,
    "direccion_municipio" TEXT NOT NULL,
    "direccion_distrito" TEXT,
    "direccion_complemento" TEXT NOT NULL,
    "mh_user" TEXT,
    "mh_password_encrypted" TEXT,
    "mh_token_encrypted" TEXT,
    "mh_token_expires_at" TIMESTAMP(3),
    "certificate_p12_base64_encrypted" TEXT,
    "certificate_password_encrypted" TEXT,
    "certificate_uploaded" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "emisores_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "clientes" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "tipo_documento" TEXT NOT NULL,
    "num_documento" TEXT NOT NULL,
    "nrc" TEXT,
    "nombre" TEXT NOT NULL,
    "nombre_comercial" TEXT,
    "telefono" TEXT,
    "correo" TEXT,
    "cod_actividad" TEXT,
    "desc_actividad" TEXT,
    "direccion_departamento" TEXT,
    "direccion_municipio" TEXT,
    "direccion_distrito" TEXT,
    "direccion_complemento" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "clientes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "productos" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "codigo" TEXT NOT NULL,
    "descripcion" TEXT NOT NULL,
    "precio_uni" DECIMAL(12,4) NOT NULL,
    "uni_medida" INTEGER NOT NULL DEFAULT 59,
    "tipo_item" INTEGER NOT NULL DEFAULT 1,
    "tributos" TEXT[] DEFAULT ARRAY['20']::TEXT[],
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "productos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "correlativos" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "tipo_dte" TEXT NOT NULL,
    "establecimiento" TEXT NOT NULL,
    "punto_venta" TEXT NOT NULL,
    "ultimo_numero" BIGINT NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "correlativos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dtes" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "tipo_dte" TEXT NOT NULL,
    "schema_version" INTEGER NOT NULL DEFAULT 2,
    "codigo_generacion" TEXT NOT NULL,
    "numero_control" TEXT,
    "estado" TEXT NOT NULL DEFAULT 'BORRADOR',
    "json_body" JSONB,
    "json_firmado" JSONB,
    "sello_recibido" TEXT,
    "respuesta_mh" JSONB,
    "creado_por" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "dtes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vehiculos" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "cliente_id" TEXT,
    "placa" TEXT NOT NULL,
    "marca" TEXT NOT NULL,
    "modelo" TEXT NOT NULL,
    "anio" INTEGER,
    "color" TEXT,
    "tipo_combustible" TEXT NOT NULL DEFAULT 'GASOLINA',
    "vin" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "vehiculos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ordenes_ingreso" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "numero_orden" TEXT NOT NULL,
    "estado" "EstadoOrdenTaller" NOT NULL DEFAULT 'EN_TALLER',
    "cliente_id" TEXT,
    "cliente_nombre" TEXT NOT NULL,
    "cliente_telefono" TEXT,
    "cliente_correo" TEXT,
    "asesor_servicio" TEXT,
    "vehiculo_id" TEXT,
    "marca" TEXT NOT NULL,
    "modelo" TEXT NOT NULL,
    "anio" INTEGER,
    "placa" TEXT NOT NULL,
    "kilometraje" INTEGER,
    "color" TEXT,
    "tipo_combustible" TEXT NOT NULL DEFAULT 'GASOLINA',
    "nivel_combustible" INTEGER NOT NULL DEFAULT 50,
    "fecha_cita" TIMESTAMP(3),
    "fecha_ingreso" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fecha_promesa" TIMESTAMP(3),
    "fecha_despacho" TIMESTAMP(3),
    "inspeccion" JSONB NOT NULL DEFAULT '{}',
    "accesorios" JSONB NOT NULL DEFAULT '{}',
    "danos" JSONB NOT NULL DEFAULT '[]',
    "observaciones_asesor" TEXT,
    "motivo_ingreso" TEXT,
    "firma_cliente" TEXT,
    "firma_asesor" TEXT,
    "creado_por" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ordenes_ingreso_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mh_envio_counters" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "ambiente" TEXT NOT NULL DEFAULT '00',
    "last_id_envio" INTEGER NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "mh_envio_counters_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "emisores_organization_id_key" ON "emisores"("organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "clientes_organization_id_tipo_documento_num_documento_key" ON "clientes"("organization_id", "tipo_documento", "num_documento");

-- CreateIndex
CREATE UNIQUE INDEX "productos_organization_id_codigo_key" ON "productos"("organization_id", "codigo");

-- CreateIndex
CREATE UNIQUE INDEX "correlativos_organization_id_tipo_dte_establecimiento_punto_key" ON "correlativos"("organization_id", "tipo_dte", "establecimiento", "punto_venta");

-- CreateIndex
CREATE UNIQUE INDEX "dtes_codigo_generacion_key" ON "dtes"("codigo_generacion");

-- CreateIndex
CREATE UNIQUE INDEX "vehiculos_organization_id_placa_key" ON "vehiculos"("organization_id", "placa");

-- CreateIndex
CREATE UNIQUE INDEX "ordenes_ingreso_organization_id_numero_orden_key" ON "ordenes_ingreso"("organization_id", "numero_orden");

-- CreateIndex
CREATE UNIQUE INDEX "mh_envio_counters_organization_id_ambiente_key" ON "mh_envio_counters"("organization_id", "ambiente");

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "emisores" ADD CONSTRAINT "emisores_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clientes" ADD CONSTRAINT "clientes_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "productos" ADD CONSTRAINT "productos_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "correlativos" ADD CONSTRAINT "correlativos_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dtes" ADD CONSTRAINT "dtes_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehiculos" ADD CONSTRAINT "vehiculos_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehiculos" ADD CONSTRAINT "vehiculos_cliente_id_fkey" FOREIGN KEY ("cliente_id") REFERENCES "clientes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ordenes_ingreso" ADD CONSTRAINT "ordenes_ingreso_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ordenes_ingreso" ADD CONSTRAINT "ordenes_ingreso_cliente_id_fkey" FOREIGN KEY ("cliente_id") REFERENCES "clientes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ordenes_ingreso" ADD CONSTRAINT "ordenes_ingreso_vehiculo_id_fkey" FOREIGN KEY ("vehiculo_id") REFERENCES "vehiculos"("id") ON DELETE SET NULL ON UPDATE CASCADE;
