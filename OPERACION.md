# Operación — API DTE (taller y persistencia)

## Variables de entorno relevantes

| Variable | Uso |
|----------|-----|
| `DATABASE_URL` | PostgreSQL (solo `postgresql://`; ver `prisma/MIGRACIONES.md`). |
| `TALLER_UPLOAD_DIR` | Carpeta raíz de **fotos** de fichas. Por defecto: `DTE_BACKEND/uploads/taller`. |
| `PORT` | API (dev: `3001`). |

Firmas de cliente/asesor van en columnas de texto en `ordenes_ingreso` (PNG base64). **No** usan `TALLER_UPLOAD_DIR`.

## Migraciones al desplegar

```powershell
cd DTE_BACKEND
npx prisma migrate deploy
npx prisma migrate status
```

Tras cambiar el schema Prisma, reiniciar la API (`npm run start:dev` o el proceso en producción).

## Respaldo (recomendado)

Un respaldo completo del taller necesita **dos piezas**:

1. **Base de datos** — incluye fichas, firmas, JSON de daños/inspección y la tabla `orden_ingreso_fotos`.
2. **Carpeta de fotos** — bytes de imagen en disco (`uploads/taller` o `TALLER_UPLOAD_DIR`).

Script incluido (Docker Postgres en marcha):

```powershell
cd DTE_BACKEND
powershell -ExecutionPolicy Bypass -File ./scripts/backup-dte.ps1
```

Genera `DTE_BACKEND/backups/YYYYMMDD-HHMMSS/` con `dte_*.sql` y copia de `taller-uploads/`.

## Arranque típico (desarrollo)

```powershell
cd DTE_BACKEND
docker compose up -d
npm run start:dev
```

```powershell
cd DTE_SYS
npm run dev
```

## Comprobaciones rápidas

- `GET http://localhost:3001/v1/health` → `200` y `database: up`
- Login en el front y abrir **Taller** → agenda / fichas

## Limpieza al eliminar ficha

Al `DELETE /v1/taller/ordenes/:id`, la API borra la fila en BD (cascade de líneas y metadatos de fotos) y elimina la carpeta `{orgId}/{ordenId}` bajo `TALLER_UPLOAD_DIR`.