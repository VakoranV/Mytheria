param(
  [string]$BotFolder = "C:\bots\mytheria-security-bot"
)

$ErrorActionPreference = "Stop"

Set-Location $BotFolder

node -v
npm -v
npm install

if (!(Test-Path ".env")) {
  Copy-Item ".env.example" ".env"
  Write-Host ".env olusturuldu. Simdi doldurman lazim: $BotFolder\.env" -ForegroundColor Yellow
  notepad ".env"
}

npm run check
npm install -g pm2
pm2 start ecosystem.config.cjs --update-env
pm2 save
pm2 logs mytheria-security-bot --lines 80
