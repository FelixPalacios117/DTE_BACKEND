# Guía de Docker para DTE El Salvador (Base de Datos y Despliegue)

Este proyecto incluye dos configuraciones de Docker:

1. **`docker-compose.yml`**: Levanta **únicamente la base de datos PostgreSQL 16**, ideal para desarrollo si tienes Docker instalado en tu máquina.
2. **`docker-compose.prod.yml` + `Dockerfile`**: Levanta el **stack completo para despliegue** (PostgreSQL 16 + API NestJS compilada y con migraciones automáticas).

---

## 1. Levantar solo la Base de Datos (Modo Desarrollo)

Si tienes Docker / Docker Desktop en tu equipo local:

```bash
# Iniciar PostgreSQL en puerto 5433
docker compose up -d

# Ver estado y logs
docker compose logs -f postgres

# Detener el contenedor
docker compose down

# Detener y borrar datos para reiniciar desde cero
docker compose down -v
```

### Conexión local a la base de datos:
* **Host:** `localhost`
* **Puerto:** `5433`
* **Usuario:** `dte`
* **Contraseña:** `dte_dev`
* **Base de datos:** `dte_dev`
* **DATABASE_URL:** `postgresql://dte:dte_dev@localhost:5433/dte_dev`

---

## 2. Despliegue Completo en Servidor / VPS (Producción o Staging)

Para desplegar en cualquier servidor Linux (Ubuntu, Debian, etc.), VPS (DigitalOcean, AWS EC2, Hetzner, etc.):

### Paso 1: Configurar variables de entorno
Crea un archivo `.env` en la raíz de `DTE_BACKEND` con las claves reales:

```env
NODE_ENV=production
PORT=3001
POSTGRES_USER=dte_prod_user
POSTGRES_PASSWORD=TuPasswordMuySegura2026!
POSTGRES_DB=dte_prod
JWT_SECRET=clave-secreta-jwt-de-produccion
JWT_REFRESH_SECRET=clave-secreta-refresh-de-produccion
ENCRYPTION_KEY=64_caracteres_hexadecimales_para_aes_256_gcm
CORS_ORIGINS=https://tudominio.com
```

### Paso 2: Construir y levantar contenedores
```bash
docker compose -f docker-compose.prod.yml up -d --build
```

Esto:
1. Compila la imagen de la API usando multi-stage build (Node 22 Alpine, usuario no-root).
2. Levanta PostgreSQL 16 con healthcheck y volumen persistente.
3. Espera a que PostgreSQL esté 100% listo (`service_healthy`).
4. Aplica automáticamente las migraciones de Prisma (`npx prisma db push`).
5. Inicia el servidor NestJS en el puerto 3001.

### Paso 3: Verificar salud del despliegue
```bash
curl http://localhost:3001/v1/health
# Respuesta esperada: {"status":"ok","database":"up","timestamp":"..."}
```

---

## 3. Comandos de Mantenimiento y Backups

### Realizar Backup de la Base de Datos:
```bash
# En contenedor local:
docker exec -t dte_postgres pg_dump -U dte -d dte_dev > backup_$(date +%Y%m%d).sql

# En contenedor producción:
docker exec -t dte_postgres_prod pg_dump -U dte_prod_user -d dte_prod > backup_prod_$(date +%Y%m%d).sql
```

### Restaurar un Backup:
```bash
cat backup.sql | docker exec -i dte_postgres psql -U dte -d dte_dev
```

