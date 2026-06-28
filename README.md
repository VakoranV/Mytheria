# Mytheria Security Bot

Mytheria icin Discord koruma, bot uzerinden moderasyon, otomatik kayit bildirimi, ses kanalinda kalma, FiveM durum takibi ve FiveM event log koprusudur.

## Ana ozellikler

- Bot surekli `1519077129583722568` ses kanalinda kalir.
- Sunucuya giren herkese `1519090080034193520` rolunu verir.
- Yeni uye gelince `1519077140635844682` kanalinda `1519076692428329052` rolunu etiketler.
- Bot komutlarini sadece `1519076695217279178`, `1519076692428329052` rolleri ve owner kullanabilir.
- `1519076695217279178` rolu sadece izinli rolleri verebilir/alabilir.
- Owner `905510931709165639` tum koruma limitlerinden muaftir.
- Kisi basi gunluk en fazla 8 kick, 4 ban uygulanir.
- Discord davet linkini sadece owner atabilir.
- Kanal/rol silme gibi tehlikeli admin hareketleri audit logtan izlenir ve loglanir.
- Manuel moderasyon strict modda yakalanir ve yetkilinin rolleri alinabilir.
- FiveM sunucu durumu `46.203.182.78:30120` uzerinden takip edilir.
- FiveM log koprusu revive, noclip, item verme, soyma, silah atesi, patlama, giris/cikis gibi eventleri Discord'a yollar.

## Discord Developer Portal

1. [Discord Developer Portal](https://discord.com/developers/applications) uzerinden uygulama olustur.
2. `Bot` sekmesinde bot olustur, tokeni resetle ve `.env` icindeki `DISCORD_TOKEN` alanina koy.
3. `Bot` sekmesinde su intentleri ac:
   - Server Members Intent
   - Message Content Intent
4. `General Information` sayfasindaki `Application ID` degerini `.env` icindeki `CLIENT_ID` alanina koy.
5. `OAuth2 > URL Generator`:
   - Scopes: `bot`, `applications.commands`
   - Bot Permissions: `Administrator`
6. Olusan linkle botu `843472317036363836` sunucusuna ekle.
7. Sunucuda bot rolunu tum yetkili rollerin ustune tasi. Yoksa bot rol veremez, rol alamaz, kick/ban atamaz.

## .env

`.env.example` dosyasini `.env` diye kopyala ve doldur. En onemli alanlar:

```env
DISCORD_TOKEN=BOT_TOKENIN
CLIENT_ID=APPLICATION_ID
GUILD_ID=843472317036363836
OWNER_ID=905510931709165639
LOG_CHANNEL_ID=1520869473353994372
FIVEM_SERVER_IP=46.203.182.78
FIVEM_SERVER_PORT=30120
FIVEM_BRIDGE_TOKEN=EN_AZ_32_KARAKTER_RASTGELE_SECRET
```

Tum log kanallarini ayri ayri istemezsen `.env.example` icindeki kanal degerleri ayni kalabilir; varsayilan hepsi `1520869473353994372` kanalina gider.

## Windows VDS kurulum

Detayli kurulum: [INSTALL_WINDOWS_VDS.md](INSTALL_WINDOWS_VDS.md)

Kisa yol:

```powershell
cd C:\bots\mytheria-security-bot
Copy-Item .env.example .env
notepad .env
npm install
npm run check
npm install -g pm2
pm2 start ecosystem.config.cjs --update-env
pm2 save
pm2 logs mytheria-security-bot --lines 80
```

Restart:

```powershell
cd C:\bots\mytheria-security-bot
pm2 restart mytheria-security-bot --update-env
pm2 save
pm2 logs mytheria-security-bot --lines 80
```

## FiveM baglantisi

`fivem-resource/mytheria_security_logger` klasorunu FiveM server resources klasorune koy.

`server.cfg`:

```cfg
ensure mytheria_security_logger

set mytheria_bot_endpoint "http://127.0.0.1:3031/fivem/log"
set mytheria_bot_token "ENV_DOSYASINDAKI_FIVEM_BRIDGE_TOKEN_ILE_AYNI"
```

Bot ve FiveM farkli makinelerdeyse `127.0.0.1` yerine bot VDS IP adresini yaz ve Windows Firewall'da `3031` TCP portunu ac. Ayni makinedeyse portu internete acma.

Admin/inventory scriptlerinde log eklemek icin:

```lua
exports['mytheria_security_logger']:LogRevive(source, targetId, { reason = 'admin command' })
exports['mytheria_security_logger']:LogNoclip(source, source, true, { command = 'noclip' })
exports['mytheria_security_logger']:LogGiveItem(source, targetId, 'water', 5, { inventory = 'qb-inventory' })
exports['mytheria_security_logger']:LogRobbery(source, targetId, { cash = 1500 })
```

## Guvenlik notlari

Bot guclu koruma saglar ama hicbir Discord botu tek basina "patlatilamaz" garanti veremez. En guvenli kurulum icin:

- Bot rolu en ustte olacak.
- Staff rollerinden direkt `Administrator`, `Ban Members`, `Kick Members`, `Manage Channels`, `Manage Roles` izinlerini kaldir.
- Moderasyon islemlerini bot komutlariyla yaptir.
- Owner hesabinda 2FA acik olsun.
- Bot tokenini kimseyle paylasma.
- FiveM bridge tokenini uzun ve rastgele yap.
