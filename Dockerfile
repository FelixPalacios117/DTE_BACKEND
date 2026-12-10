# ==============================================================================
# Dockerfile Multi-Stage para NestJS API DTE El Salvador
# Optimizado para producción: ligero, seguro (usuario no-root) y con Prisma
# ==============================================================================

# ------------------------------------------------------------------------------
# Etapa 1: Dependencias
# ------------------------------------------------------------------------------
FROM node:22-alpine AS deps
WORKDIR /app

# Instalar dependencias del sistema necesarias para Prisma y node-gyp en Alpine
RUN apk add --no-cache libc6-compat openssl

COPY package.json package-lock.json ./
RUN npm ci

# ------------------------------------------------------------------------------
# Etapa 2: Builder
# ------------------------------------------------------------------------------
FROM node:22-alpine AS builder
WORKDIR /app

RUN apk add --no-cache libc6-compat openssl

COPY --from=deps /app/node_modules ./node_modules
COPY package.json package-lock.json tsconfig*.json nest-cli.json ./
COPY prisma ./prisma
COPY src ./src

# Generar cliente tipado de Prisma y compilar TypeScript a JavaScript
RUN npx prisma generate
RUN npm run build

# Limpiar dependencias de desarrollo para dejar solo las de producción
RUN npm prune --production

# ------------------------------------------------------------------------------
# Etapa 3: Runner (Producción)
# ------------------------------------------------------------------------------
FROM node:22-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3001

# OpenSSL necesario para el motor de consultas de Prisma en Alpine
RUN apk add --no-cache openssl libc6-compat dumb-init curl

# Usar usuario sin privilegios 'node' por seguridad
USER node

# Copiar artefactos compilados y dependencias de producción
COPY --chown=node:node --from=builder /app/node_modules ./node_modules
COPY --chown=node:node --from=builder /app/dist ./dist
COPY --chown=node:node --from=builder /app/prisma ./prisma
COPY --chown=node:node --from=builder /app/package.json ./package.json
COPY --chown=node:node docker/docker-entrypoint.sh ./docker-entrypoint.sh

# Dar permisos de ejecución al script de entrada
USER root
RUN chmod +x ./docker-entrypoint.sh
USER node

EXPOSE 3001

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD curl -f http://localhost:3001/v1/health || exit 1

ENTRYPOINT ["/usr/bin/dumb-init", "--"]
CMD ["./docker-entrypoint.sh"]

