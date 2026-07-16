$ErrorActionPreference = "Stop"
Set-Location "C:\betlens"

if (-not $env:POCKETBASE_ADMIN_EMAIL) {
  throw "Defina POCKETBASE_ADMIN_EMAIL como variavel de ambiente do Windows."
}

if (-not $env:POCKETBASE_ADMIN_PASSWORD) {
  throw "Defina POCKETBASE_ADMIN_PASSWORD como variavel de ambiente do Windows."
}

if (-not $env:BETLENS_PROVIDER_API_TOKEN) {
  throw "Defina BETLENS_PROVIDER_API_TOKEN como variavel de ambiente do Windows."
}

npm run api:sync-all
