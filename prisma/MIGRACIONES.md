# Migraciones Prisma — solo PostgreSQL del proyecto DTE

## Reglas (obligatorias)

| Permitido | Prohibido |
|-----------|-----------|
| `DATABASE_URL` → `postgresql://` **localhost** / Docker (`DTE_BACKEND/docker-compose.yml`, puerto **5433** en dev) | Otros motores (SQL Server, MySQL, etc.) |
| `npx prisma migrate deploy` contra **tu** instancia DTE | Bases ajenas al proyecto DTE |

El arranque de la API ejecuta `assertAllowedDatabaseUrl()` (`src/core/config/database-url.guard.ts`) y **aborta** si la URL no es PostgreSQL.

## Migración baseline

- Carpeta: `prisma/migrations/20251202031500_baseline_dte_postgres/`
- Incluye **todo** el schema actual (organizaciones, DTE, taller, `mh_envio_counters`).

### Base de datos que ya existía (creada con `db push`)

Marca la migración como aplicada **sin volver a ejecutar DDL**:

```powershell
cd DTE_BACKEND
# Verificar que .env apunta a Postgres local:
# DATABASE_URL=postgresql://dte:dte_dev@localhost:5433/dte_dev
npx prisma migrate resolve --applied 20251202031500_baseline_dte_postgres
```

### Base de datos nueva (vacía)

```powershell
cd DTE_BACKEND
docker compose up -d
npx prisma migrate deploy
```

### Desarrollo día a día

```powershell
npx prisma migrate dev --name descripcion_cambio
```

Usa únicamente la instancia PostgreSQL de este proyecto (`DATABASE_URL` en `.env`).