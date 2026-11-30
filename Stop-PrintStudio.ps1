$ErrorActionPreference = 'Stop'
$studioPidPath = Join-Path $PSScriptRoot '.server.pid'
if (-not (Test-Path -LiteralPath $studioPidPath)) { Write-Output 'Kein von diesem Starter registrierter Prozess.'; exit }
$studioPid = [int](Get-Content -LiteralPath $studioPidPath)
$studioProcess = Get-CimInstance Win32_Process -Filter "ProcessId=$studioPid"
$studioServer = Join-Path $PSScriptRoot 'server.mjs'
if ($studioProcess -and $studioProcess.Name -eq 'node.exe' -and $studioProcess.CommandLine.Contains('"' + $studioServer + '"')) {
  Stop-Process -Id $studioPid
  Remove-Item -LiteralPath $studioPidPath
  Write-Output 'Print Studio wurde beendet.'
} else { Write-Output 'Der registrierte Prozess gehört nicht mehr zu Print Studio; er wurde nicht beendet.' }
