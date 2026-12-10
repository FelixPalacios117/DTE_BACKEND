#!/bin/sh
set -e

echo "[DTE Entrypoint] Aplicando migraciones de Prisma en la base de datos..."
npx prisma db push --skip-generate

echo "[DTE Entrypoint] Iniciando servidor NestJS en producción..."
exec node dist/main.js

