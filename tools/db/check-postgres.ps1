# Comprobación de solo lectura de PostgreSQL 17 (ARCHITECTURE §16.1). No se conecta con credenciales,
# no crea bases ni roles y no modifica la configuración. No toca el PostgreSQL 18 portable.
$ErrorActionPreference = 'Stop'
$bin = 'C:\Program Files\PostgreSQL\17\bin'
$data = 'C:\Program Files\PostgreSQL\17\data'

& (Join-Path $bin 'psql.exe') --version
& (Join-Path $bin 'pg_isready.exe') -h localhost -p 5432
"pg_isready: $LASTEXITCODE (0 = acepta conexiones)"

$svc = Get-CimInstance Win32_Service -Filter "Name='postgresql-x64-17'"
"Servicio postgresql-x64-17: $($svc.State), inicio $($svc.StartMode), cuenta $($svc.StartName)"

Get-NetTCPConnection -State Listen -LocalPort 5432 -ErrorAction SilentlyContinue |
  ForEach-Object { "Escucha en $($_.LocalAddress):$($_.LocalPort)" }

foreach ($f in 'postgresql.conf', 'pg_hba.conf') {
  $p = Join-Path $data $f
  if (Test-Path $p) {
    "--- $f (líneas relevantes)"
    Get-Content $p | Where-Object {
      $_ -match '^\s*(listen_addresses|port|password_encryption|ssl)\s*=' -or ($f -eq 'pg_hba.conf' -and $_ -match '^\s*(host|local)\s')
    }
  }
}
