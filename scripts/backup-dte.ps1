# Respaldo local: dump PostgreSQL (Docker) + carpeta de fotos del taller.
# Uso (desde DTE_BACKEND):
#   powershell -ExecutionPolicy Bypass -File ./scripts/backup-dte.ps1

$ErrorActionPreference = "Stop"
$baseDir = Split-Path -Parent $PSScriptRoot
$backupRoot = Join-Path $baseDir "backups"
$stamp = Get-Date -Format "yyyyMMdd-HHmmss"
$dest = Join-Path $backupRoot $stamp

New-Item -ItemType Directory -Force -Path $dest | Out-Null

$pgUser = $env:POSTGRES_USER
if (-not $pgUser) { $pgUser = "dte" }
$pgDb = $env:POSTGRES_DB
if (-not $pgDb) { $pgDb = "dte_dev" }

$sqlFile = Join-Path $dest "dte_$pgDb.sql"
Write-Host "Dump PostgreSQL -> $sqlFile"

docker compose -f (Join-Path $baseDir "docker-compose.yml") exec -T postgres `
  pg_dump -U $pgUser --no-owner --no-acl $pgDb |
  Set-Content -Path $sqlFile -Encoding utf8

$uploadsSrc = Join-Path $baseDir "uploads\taller"
if (Test-Path $uploadsSrc) {
  $uploadsDest = Join-Path $dest "taller-uploads"
  Write-Host "Copiando fotos taller -> $uploadsDest"
  Copy-Item -Path $uploadsSrc -Destination $uploadsDest -Recurse
} else {
  Write-Host "Sin carpeta uploads/taller (ninguna foto aún)."
}

$readme = @"
Respaldo DTE — $stamp

- dte_$pgDb.sql : base PostgreSQL (firmas en ordenes_ingreso, metadatos de fotos).
- taller-uploads/ : archivos de imagen referenciados por orden_ingreso_fotos (si existía).

Restaurar DB (ejemplo, con contenedor en marcha):
  Get-Content dte_$pgDb.sql | docker compose exec -T postgres psql -U $pgUser -d $pgDb

Variables opcionales: POSTGRES_USER, POSTGRES_DB.
Ruta de fotos en API: TALLER_UPLOAD_DIR en .env (por defecto uploads/taller).
"@
Set-Content -Path (Join-Path $dest "README.txt") -Value $readme -Encoding utf8

Write-Host "Listo: $dest"