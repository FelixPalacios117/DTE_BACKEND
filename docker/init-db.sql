-- Script de inicialización para PostgreSQL DTE El Salvador
-- Se ejecuta automáticamente la primera vez que se crea el volumen en Docker.

-- Asegurar zona horaria estándar de El Salvador (UTC-6)
ALTER DATABASE dte_dev SET timezone TO 'America/El_Salvador';

-- Extensiones para UUIDs y criptografía
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

