$ErrorActionPreference = "Stop"

$Root = Split-Path -Parent $PSScriptRoot
$ZipPath = Join-Path $Root "mytheria-security-bot.zip"

if (Test-Path $ZipPath) {
  Remove-Item $ZipPath -Force
}

$Exclude = @(".git", "node_modules", "data", "logs", ".env", "mytheria-security-bot.zip")
$Items = Get-ChildItem -Path $Root -Force | Where-Object { $Exclude -notcontains $_.Name }

Compress-Archive -Path $Items.FullName -DestinationPath $ZipPath -Force
Write-Host "Hazir: $ZipPath"
