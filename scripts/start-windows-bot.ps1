$ErrorActionPreference = "Stop"

$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root

npm install
npm run check
pm2 startOrRestart ecosystem.config.cjs --update-env
pm2 save
pm2 logs mytheria-security-bot --lines 80
