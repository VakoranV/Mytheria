# Mytheria Windows 10 VDS Kurulum

Bu kurulum zip indirip Windows 10 VDS uzerinde calistirmak icindir.

## 1. VDS hazirligi

PowerShell'i yonetici olarak ac:

```powershell
Set-ExecutionPolicy RemoteSigned -Scope CurrentUser
New-Item -ItemType Directory -Force C:\bots | Out-Null
```

Node.js 20 LTS kur:

```powershell
winget install OpenJS.NodeJS.LTS
```

PowerShell'i kapatip tekrar ac, sonra kontrol et:

```powershell
node -v
npm -v
```

## 2. Zip ile kurulum

Zip dosyasini `C:\bots` icine ac. Klasor yolu soyle olsun:

```text
C:\bots\mytheria-security-bot
```

Sonra:

```powershell
cd C:\bots\mytheria-security-bot
Copy-Item .env.example .env
notepad .env
```

`.env` dosyasinda en az sunlari doldur:

```env
DISCORD_TOKEN=BOT_TOKENIN
CLIENT_ID=APPLICATION_ID
FIVEM_BRIDGE_TOKEN=UZUN_RASTGELE_SECRET
```

## 3. Baslatma

```powershell
cd C:\bots\mytheria-security-bot
npm install
npm run doctor
npm run check
npm install -g pm2
pm2 start ecosystem.config.cjs --update-env
pm2 save
pm2 logs mytheria-security-bot --lines 80
```

## 4. Restart

```powershell
cd C:\bots\mytheria-security-bot
pm2 restart mytheria-security-bot --update-env
pm2 save
pm2 logs mytheria-security-bot --lines 80
```

## 5. FiveM bridge portu

FiveM server botla ayni Windows VDS uzerindeyse port acmana gerek yok. `server.cfg` icinde:

```cfg
set mytheria_bot_endpoint "http://127.0.0.1:3031/fivem/log"
```

FiveM farkli VDS uzerindeyse bot VDS'de `3031` portunu ac:

```powershell
New-NetFirewallRule -DisplayName "Mytheria Bot FiveM Bridge 3031" -Direction Inbound -Protocol TCP -LocalPort 3031 -Action Allow
```

Bu durumda `server.cfg`:

```cfg
set mytheria_bot_endpoint "http://BOT_VDS_IP:3031/fivem/log"
set mytheria_bot_token "ENV_DOSYASINDAKI_FIVEM_BRIDGE_TOKEN_ILE_AYNI"
```

## 6. Log izleme

```powershell
pm2 logs mytheria-security-bot --lines 120
```

## 7. Zip hazirlama

Local bilgisayarda zip almak icin:

```powershell
cd "C:\Users\efeal\Documents\Mytheria dc"
npm run zip
```

Olusan `mytheria-security-bot.zip` dosyasini dosya.co veya MediaFire'a yukleyip VDS'de indirebilirsin.
