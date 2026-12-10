param (
    [string]$Action = "status"
)

$baseDir = Split-Path -Parent $PSScriptRoot
$pgBin = Join-Path $baseDir ".pg_local\pgsql\bin"
$pgData = Join-Path $baseDir ".pg_local\data"
$pgLog = Join-Path $baseDir ".pg_local\pg.log"

if (!(Test-Path "$pgBin\pg_ctl.exe")) {
    Write-Error "PostgreSQL binaries not found at $pgBin."
    exit 1
}

switch ($Action.ToLower()) {
    "start" {
        if (!(Test-Path $pgData)) {
            Write-Output "Inicializando cluster PostgreSQL..."
            & "$pgBin\initdb.exe" -D $pgData -U dte -A trust -E UTF8
        }
        Write-Output "Iniciando PostgreSQL en puerto 5433..."
        & "$pgBin\pg_ctl.exe" -D $pgData -l $pgLog -o "-p 5433" start
    }
    "stop" {
        Write-Output "Deteniendo PostgreSQL..."
        & "$pgBin\pg_ctl.exe" -D $pgData stop
    }
    "status" {
        & "$pgBin\pg_ctl.exe" -D $pgData status
    }
    default {
        Write-Output "Uso: .\manage-db.ps1 [start|stop|status]"
    }
}

