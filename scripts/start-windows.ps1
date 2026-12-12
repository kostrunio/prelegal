# Builds the Prelegal image and starts it at http://localhost:8000.
Set-Location (Join-Path $PSScriptRoot "..")

# Remove any previous container; an error here only means there was none.
docker rm -f prelegal *> $null

$ErrorActionPreference = "Stop"
docker build -t prelegal .
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
$envFile = @()
if (Test-Path .env) { $envFile = @("--env-file", ".env") }
docker run -d --name prelegal -p 8000:8000 @envFile prelegal
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
Write-Host "Prelegal is running at http://localhost:8000"
