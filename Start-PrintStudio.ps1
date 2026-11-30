param([switch]$NoBrowser)
$ErrorActionPreference = 'Stop'
$studioPath = $PSScriptRoot
$studioUrl = 'http://127.0.0.1:4328'
$studioRunning = $false
try {
  $studioHealth = Invoke-RestMethod -Uri "$studioUrl/health" -TimeoutSec 2
  $studioRunning = $studioHealth.app -eq 'nexora-print-studio'
} catch {}
if (-not $studioRunning) {
  $studioNode = (Get-Command node.exe -ErrorAction Stop).Source
  if (-not (Test-Path -LiteralPath (Join-Path $studioPath 'dist/index.html'))) { throw 'Die fertige Anwendung fehlt. Im Ordner print-studio zuerst npm install und npm run build ausführen.' }
  $studioServer = Join-Path $studioPath 'server.mjs'
  $studioProcess = Start-Process -FilePath $studioNode -ArgumentList ('"' + $studioServer + '"') -WorkingDirectory $studioPath -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $studioPath 'server.log') -RedirectStandardError (Join-Path $studioPath 'server-error.log')
  $studioProcess.Id | Set-Content -LiteralPath (Join-Path $studioPath '.server.pid')
  for ($studioTry = 0; $studioTry -lt 30; $studioTry++) {
    Start-Sleep -Milliseconds 200
    try {
      $studioHealth = Invoke-RestMethod -Uri "$studioUrl/health" -TimeoutSec 1
      if ($studioHealth.app -eq 'nexora-print-studio') { $studioRunning = $true; break }
    } catch {}
  }
  if (-not $studioRunning) { throw 'Print Studio konnte nicht starten. Bitte server-error.log prüfen; möglicherweise ist Port 4328 belegt.' }
}
if (-not $NoBrowser) { Start-Process $studioUrl }
Write-Output "Print Studio läuft lokal: $studioUrl"
